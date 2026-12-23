import { Request, Response, NextFunction } from 'express';

/** Rutas cuyo cuerpo lleva una clave: el mensaje del parser cita un trozo de lo recibido (SCRUM-2151). */
const CON_CLAVE_EN_EL_CUERPO = '/admin/conexion-ia';

export function jsonError(err: any, req: Request, res: Response, next: NextFunction) {
  if (err?.type === 'entity.parse.failed') {
    if (req.path.toLowerCase().startsWith(CON_CLAVE_EN_EL_CUERPO)) return res.status(400).json({ error: 'invalid_json' });
    return res.status(400).json({ error: 'invalid_json', details: err.message });
  }
  return next(err);
}
