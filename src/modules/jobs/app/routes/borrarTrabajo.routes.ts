// src/modules/jobs/app/routes/borrarTrabajo.routes.ts — SCRUM-2007 (1.ª mitad) · DELETE /admin/jobs/:id
//
// En su fichero, como las fotos del presupuesto (SCRUM-1981 a): `jobs.routes.ts` también emite facturas
// (collect-rest, consolidar), y esta ruta no tiene nada que hacer al lado del camino de emisión.
//
// CONTRATO (para quien haga la pantalla, T3/T4):
//   · 204, sin cuerpo  → eliminado, con sus fotos. No hay deshacer.
//   · 409 `{ error: 'trabajo_con_documentos', message: <T5>, documentos: [...] }` → tiene documentos;
//     `documentos` ⊆ presupuesto | parte | albaran | gasto | cobro. La salida es archivar (2.ª mitad).
//   · 404 `{ error: 'not_found' }` → no existe o es de otro comercio (no se confirma cuál).
//   · 403 `{ error: 'forbidden', required_role: 'admin' }` → no es el jefe.
//   · 400 `{ error: 'invalid_id' }`.
// Las reglas, el cerrojo y lo que NO cubre, en `../../domain/borradoTrabajo.ts`.
import { Router } from 'express';
import { requireRole } from '../../../../core/http/authMiddleware';
import { cabeEnColumnaInt } from '../../../../core/validation/enteroDeColumna';
import {
  eliminarTrabajoVacio,
  ERROR_TRABAJO_CON_DOCUMENTOS,
  COPY_TRABAJO_CON_DOCUMENTOS,
} from '../../domain/borradoTrabajo';

const router = Router();

router.delete('/:id', requireRole('admin'), async (req, res) => {
  try {
    const id = Number(req.params.id);
    if (!cabeEnColumnaInt(id)) return res.status(400).json({ error: 'invalid_id' });
    const r = await eliminarTrabajoVacio(req.merchantId!, id, req.teamMemberId ?? null);
    if (r.resultado === 'no_existe') return res.status(404).json({ error: 'not_found' });
    if (r.resultado === 'con_documentos') {
      return res.status(409).json({ error: ERROR_TRABAJO_CON_DOCUMENTOS, message: COPY_TRABAJO_CON_DOCUMENTOS, documentos: r.documentos });
    }
    return res.status(204).end();
  } catch (err: any) {
    console.error('[DELETE /admin/jobs/:id]', err?.message || err);
    return res.status(500).json({ error: 'internal_error' });
  }
});

export default router;
