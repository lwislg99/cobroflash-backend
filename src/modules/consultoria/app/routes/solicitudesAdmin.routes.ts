// src/modules/consultoria/app/routes/solicitudesAdmin.routes.ts — SCRUM-2159 (S1)
//
// POR QUÉ EXISTE. El formulario de /consultoria/ guarda cada solicitud en `consultoria_solicitudes`
// (SCRUM-2003) y nada las enseñaba: quien escribió podía estar esperando sin que nadie lo supiera.
//
// QUÉ HACE: `GET /admin/plataforma/consultoria`, SOLO LECTURA. La más nueva primero, con tope.
//
// LA PUERTA es la de `GET /admin/metrics/platform-funnel` y `planAdmin.routes.ts`: `requireRole('admin')`
// delante y, detrás, `isVerifiedPlatformOwner` del merchant de la SESIÓN. Hacen falta las dos: la de
// dueño mira el merchant, no quién llama, y sin la de rol un operario de la cuenta dueña pasaría.
//
// No filtra por `req.merchantId` porque la tabla no tiene comercio: son personas que escribieron a
// YaQu, no clientes de nadie. Por eso la puerta va ANTES de leer una sola fila.
//
// Son datos personales: nada de lo que hay en las filas va al log, tampoco si la consulta falla.
import { Router } from 'express';
import { prisma } from '../../../../core/db/prisma';
import { requireRole } from '../../../../core/http/authMiddleware';
import { isVerifiedPlatformOwner } from '../../../../core/config/env';

const router = Router();

/** Cuántas se entregan como mucho. Si hay más, la respuesta lo DICE (`hayMas`): no se callan. */
export const TOPE_SOLICITUDES = 200;

router.get('/', requireRole('admin'), async (req, res) => {
  try {
    const yo = await prisma.merchant.findUnique({
      where: { id: req.merchantId },
      select: { email: true, isPlatformOwner: true },
    });
    if (!isVerifiedPlatformOwner(yo)) return res.status(403).json({ error: 'forbidden' });

    const filas = await prisma.consultoriaSolicitud.findMany({
      orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
      take: TOPE_SOLICITUDES + 1,
      select: { createdAt: true, nombre: true, empresa: true, contacto: true, personas: true, texto: true },
    });
    return res.json({
      solicitudes: filas.slice(0, TOPE_SOLICITUDES).map(({ createdAt, ...resto }) => ({ fecha: createdAt, ...resto })),
      hayMas: filas.length > TOPE_SOLICITUDES,
    });
  } catch (err: any) {
    console.error('[GET /admin/plataforma/consultoria]', err?.code || err?.name || 'error desconocido');
    return res.status(500).json({ error: 'internal_error' });
  }
});

export default router;
