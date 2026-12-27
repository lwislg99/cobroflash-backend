import { Router } from 'express';
import { getHomeMetrics, getInicioOperario, getFunnelMetrics, getServiceMetrics, getTeamMetrics, getActividadEquipo, getPlatformFunnel, getOperariosMetrics } from '../../domain/metrics.service';
import { requireRole } from '../../../../core/http/authMiddleware';
import { getWhatsAppMetrics } from '../../../messaging/domain/whatsappLog.service';
import { prisma } from '../../../../core/db/prisma';
import { isVerifiedPlatformOwner } from '../../../../core/config/env';
import { veEconomiaDelNegocio } from '../../../../core/visibilidadEconomica'; // SCRUM-1762am
import { quienPideDe, whereFacturasVisibles } from '../../../../core/documentos/accesoALaFactura'; // SCRUM-1555, SCRUM-2138
import { wherePresupuestosVisibles } from '../../../../core/documentos/accesoAlPresupuesto'; // SCRUM-1555

const router = Router();

router.get('/home', requireRole('admin'), async (req, res) => {
  try {
    const metrics = await getHomeMetrics(req.merchantId);
    return res.json(metrics);
  } catch (err) {
    console.error('[GET /admin/metrics/home]', err);
    return res.status(500).json({ error: 'internal_error' });
  }
});

// SCRUM-1317: la portada del OPERARIO. Ruta propia y no un recorte por rol de `/home`: así
// `/home` se puede cerrar de verdad y esta no devuelve ni un importe agregado del negocio.
// Declarada en TECNICO_ALLOWED con su motivo.
router.get('/inicio', async (req, res) => {
  try {
    // SCRUM-1555 · la actividad reciente, sólo de los presupuestos que quien pregunta puede ver.
    // SCRUM-2138, SCRUM-2140 · y los globos de Facturas y de Presupuestos, sólo de lo que le enseña cada lista.
    const quien = quienPideDe(req);
    const inicio = await getInicioOperario(
      req.merchantId,
      await wherePresupuestosVisibles(quien),
      await whereFacturasVisibles(quien),
    );
    // SCRUM-1762am · cuántas facturas suyas están sin cobrar es estado de cobro: al operario no le viaja.
    const { pendingCount: _sinCobrar, ...sinCobro } = inicio;
    return res.json(veEconomiaDelNegocio(req.userRole) ? inicio : sinCobro);
  } catch (err) {
    console.error('[GET /admin/metrics/inicio]', err);
    return res.status(500).json({ error: 'internal_error' });
  }
});

router.get('/funnel', requireRole('admin'), async (req, res) => {
  try {
    const metrics = await getFunnelMetrics(req.merchantId);
    return res.json(metrics);
  } catch (err) {
    console.error('[GET /admin/metrics/funnel]', err);
    return res.status(500).json({ error: 'internal_error' });
  }
});

router.get('/services', requireRole('admin'), async (req, res) => {
  try {
    const metrics = await getServiceMetrics(req.merchantId);
    return res.json(metrics);
  } catch (err) {
    console.error('[GET /admin/metrics/services]', err);
    return res.status(500).json({ error: 'internal_error' });
  }
});

// V0-3: funnel de plataforma — SOLO cuentas owner; el resto recibe 403.
// SCRUM-102: dos factores (email en OWNER_EMAILS + Merchant.isPlatformOwner en BD).
// SCRUM-1317: `requireRole('admin')` DELANTE, y la puerta de dueño intacta detrás. La de dueño
// mira el MERCHANT, no quién llama: sin la de rol, un operario dado de alta en la cuenta dueña
// de la plataforma veía el embudo de todos los merchants. Y un gate inline no lo ve la red de
// SCRUM-55; con `requireRole` la ruta queda declarada. Autorizado en SCRUM-1317, comentario 17780.
router.get('/platform-funnel', requireRole('admin'), async (req, res) => {
  try {
    const m = await prisma.merchant.findUnique({
      where: { id: req.merchantId },
      select: { email: true, isPlatformOwner: true },
    });
    if (!isVerifiedPlatformOwner(m)) return res.status(403).json({ error: 'forbidden' });

    return res.json(await getPlatformFunnel());
  } catch (err) {
    console.error('[GET /admin/metrics/platform-funnel]', err);
    return res.status(500).json({ error: 'internal_error' });
  }
});

// J8: métricas de coste y entrega de WhatsApp del merchant (mes en curso)
router.get('/whatsapp', requireRole('admin'), async (req, res) => {
  try {
    return res.json(await getWhatsAppMetrics(req.merchantId));
  } catch (err) {
    console.error('[GET /admin/metrics/whatsapp]', err);
    return res.status(500).json({ error: 'internal_error' });
  }
});

// SCRUM-55: métricas por miembro del equipo. SOLO Admin — S1 marca "equipo" como ❌ para
// Técnico, igual que /operarios de aquí abajo; no era una duda de producto, estaba decidido.
// Esta es LA ruta que dio nombre al ticket y aun así acabó aparcada en la lista de las 25:
// verificada en PRODUCCIÓN con sesión de Operario real devolvía 200 con los gates ya puestos.
router.get('/team', requireRole('admin'), async (req, res) => {
  try {
    const metrics = await getTeamMetrics(req.merchantId);
    return res.json(metrics);
  } catch (err) {
    console.error('[GET /admin/metrics/team]', err);
    return res.status(500).json({ error: 'internal_error' });
  }
});

// SCRUM-1341: la actividad del equipo que ve el TÉCNICO, sin importes. Ruta propia y no un
// recorte por rol de `/team`: `/team` sigue exigiendo admin y ésta no consulta ni una factura.
// Declarada en TECNICO_ALLOWED con su motivo.
router.get('/actividad-equipo', async (req, res) => {
  try {
    return res.json(await getActividadEquipo(req.merchantId));
  } catch (err) {
    console.error('[GET /admin/metrics/actividad-equipo]', err);
    return res.status(500).json({ error: 'internal_error' });
  }
});

// SCRUM-24 (OPERARIO-3): resumen de supervisión por operario. SOLO Admin — el gate va
// aquí, en el BACKEND (regla S3), además de estar en ADMIN_ONLY_ROUTES para que la suite
// A12.4 exija 403 al técnico. Ocultar el nav en el front es UX, no seguridad.
router.get('/operarios', requireRole('admin'), async (req, res) => {
  try {
    return res.json(await getOperariosMetrics(req.merchantId));
  } catch (err) {
    console.error('[GET /admin/metrics/operarios]', err);
    return res.status(500).json({ error: 'internal_error' });
  }
});

export default router;
