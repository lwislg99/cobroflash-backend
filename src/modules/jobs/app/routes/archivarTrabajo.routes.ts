// src/modules/jobs/app/routes/archivarTrabajo.routes.ts — SCRUM-2127
//
// En su fichero, como `borrarTrabajo.routes.ts`: `jobs.routes.ts` también emite facturas.
//
// CONTRATO (para la pantalla, S2). Los dos sin cuerpo y solo para el jefe:
//   · POST /admin/jobs/:id/archivar    → 200 `{ id, archivedAt: <fecha> }`
//   · POST /admin/jobs/:id/desarchivar → 200 `{ id, archivedAt: null }`
//     Repetirlos contesta lo mismo y no cambia nada. Valen en cualquier estado y con papeles.
//   · 404 `{ error: 'not_found' }` → no existe o es de otro comercio · 403 → no es el jefe · 400 `invalid_id`.
//   · GET /admin/jobs → SIN archivados · GET /admin/jobs?archivados=1 → SOLO los archivados (misma forma).
//   · Cada trabajo, en la lista y en la ficha, trae `archivedAt` (null = no archivado).
//   · 🔴 «Por cobrar» lo suma la PANTALLA con la lista (`resumenDeLaLista`, jobsView.js; la usa también el
//     Inicio): para que no baje al archivar, tiene que sumar las DOS listas. Cada una corta en 200.
import { Router } from 'express';
import { requireRole } from '../../../../core/http/authMiddleware';
import { cabeEnColumnaInt } from '../../../../core/validation/enteroDeColumna';
import { archivarTrabajo, desarchivarTrabajo } from '../../domain/archivadoTrabajo';

const router = Router();

router.post('/:id/archivar', requireRole('admin'), async (req, res) => {
  try {
    const id = Number(req.params.id);
    if (!cabeEnColumnaInt(id)) return res.status(400).json({ error: 'invalid_id' });
    const r = await archivarTrabajo(req.merchantId!, id, req.teamMemberId ?? null);
    if (r.resultado === 'no_existe') return res.status(404).json({ error: 'not_found' });
    return res.json({ id, archivedAt: r.archivedAt });
  } catch (err: any) {
    console.error('[POST /admin/jobs/:id/archivar]', err?.message || err);
    return res.status(500).json({ error: 'internal_error' });
  }
});

router.post('/:id/desarchivar', requireRole('admin'), async (req, res) => {
  try {
    const id = Number(req.params.id);
    if (!cabeEnColumnaInt(id)) return res.status(400).json({ error: 'invalid_id' });
    const r = await desarchivarTrabajo(req.merchantId!, id, req.teamMemberId ?? null);
    if (r.resultado === 'no_existe') return res.status(404).json({ error: 'not_found' });
    return res.json({ id, archivedAt: r.archivedAt });
  } catch (err: any) {
    console.error('[POST /admin/jobs/:id/desarchivar]', err?.message || err);
    return res.status(500).json({ error: 'internal_error' });
  }
});

export default router;
