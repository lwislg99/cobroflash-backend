// src/modules/messaging/app/routes/silencio.routes.ts — SCRUM-1915 ②
//
// SILENCIAR A UN CLIENTE, por HTTP. Se monta en `/admin/customers` (detrás de `requireAuth`):
//
//   GET    /admin/customers/:id/silencio   → { silenciado, desde }   cualquier miembro del equipo
//   POST   /admin/customers/:id/silencio   → silencia                 SOLO el jefe (rol admin)
//   DELETE /admin/customers/:id/silencio   → quita el silencio        SOLO el jefe (rol admin)
//
// Todo filtra por `req.merchantId` (regla 2): un cliente de otro merchant es 404, no 403.
// La pantalla (la ficha del cliente) NO es de este carril: queda declarada en docs/master/SCRUM-1915.md
// con sus literales ya firmados (SCRUM-1656 c.23150).
import { Router, Request, Response, NextFunction } from 'express';
import { prisma } from '../../../../core/db/prisma';
import { requireRole } from '../../../../core/http/authMiddleware';
import { estadoDeSilencio, silenciarCliente, quitarSilencio, type BaseDelSilencio, type EstadoDeSilencio } from '../../../../core/envios/silencio';

const router = Router();
const base = prisma as unknown as BaseDelSilencio;

function responder(res: Response, r: EstadoDeSilencio) {
  if (r.ok) return res.json({ silenciado: r.silenciado, desde: r.desde });
  if (r.motivo === 'not_found') return res.status(404).json({ error: 'not_found' });
  // La lista no se puede leer: se dice, no se contesta «no silenciado».
  return res.status(503).json({ error: 'silencio_no_comprobable' });
}

router.get('/:id/silencio', async (req: Request, res: Response, next: NextFunction) => {
  try {
    responder(res, await estadoDeSilencio(base, req.merchantId, Number(req.params.id)));
  } catch (e) { next(e); }
});

router.post('/:id/silencio', requireRole('admin'), async (req: Request, res: Response, next: NextFunction) => {
  try {
    responder(res, await silenciarCliente(base, req.merchantId, Number(req.params.id)));
  } catch (e) { next(e); }
});

router.delete('/:id/silencio', requireRole('admin'), async (req: Request, res: Response, next: NextFunction) => {
  try {
    responder(res, await quitarSilencio(base, req.merchantId, Number(req.params.id)));
  } catch (e) { next(e); }
});

export default router;
