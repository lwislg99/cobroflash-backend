// src/modules/billing/app/routes/payMp.routes.ts
// SCRUM-90: identificado por Charge.receiptToken (patrón SCRUM-74/85), NO por el
// chargeId autoincremental.
import { Router } from 'express';
import { prisma } from '../../../../core/db/prisma';
import { documentNotFoundHtml } from '../../../../core/http/publicNotFound';
import { comercioSuprimido } from '../../domain/comercioSuprimido'; // SCRUM-1573b
import { cobroDeFacturaAnulada } from '../../domain/cobroDeFacturaAnulada'; // SCRUM-2191
import { config, BASE_URL } from '../../../../core/config/env';
import { esc, formatMoneyEs } from '../../../../core/utils/utils';
import { createMpPreference } from '../../../../integrations/mercadopago';
import { etiquetaEstiloDePago, estiloDeResultadoMp } from './pagoEstilo'; // SCRUM-1723c (style-src 'self'): solo el marcado

const router = Router();

// SCRUM-1449 · textos firmados por el fundador en Jira (c.18285). Los lee el CLIENTE FINAL: ni
// «merchant» ni una promesa de aviso que no siempre se cumple.
const MSG_MP_NO_DISPONIBLE = 'Ahora mismo no se puede pagar con Mercado Pago. Contacta con el profesional.';
const MSG_MP_SIN_CONEXION  = 'Error al conectar con Mercado Pago. Inténtalo de nuevo.';

/**
 * SCRUM-1449 · el 503 y el 502 de `/pay/mp/:token`, en la misma página que el resultado y no en
 * texto plano. Solo el envoltorio: qué rama contesta lo sigue decidiendo la ruta.
 */
function avisoMpHtml(msg: string): string {
  return `<!doctype html>
<html lang="es">
<head>
  <meta charset="utf-8"/>
  <meta name="viewport" content="width=device-width,initial-scale=1"/>
  <meta name="robots" content="noindex"/>
  <title>${esc(msg)} — YaQu</title>
  <link rel="stylesheet" href="/fonts/inter.css"/>
  ${etiquetaEstiloDePago('mp-aviso')}
</head>
<body>
  <div class="card">
    <div class="emoji">⚠️</div>
    <h1>${esc(msg)}</h1>
  </div>
</body>
</html>`;
}

/**
 * GET /pay/mp/:token
 * Crea (o reutiliza) una preferencia de Mercado Pago y redirige al checkout.
 */
router.get('/mp/:token', async (req, res) => {
  const token = req.params.token;

  const charge = await prisma.charge.findUnique({
    where: { receiptToken: token },
    include: { customer: true, merchant: true },
  });

  if (!charge)            return res.status(404).send(documentNotFoundHtml());
  if (comercioSuprimido(charge.merchant)) return res.status(404).send(documentNotFoundHtml()); // SCRUM-1573b
  if (charge.status === 'paid')    return res.redirect(`${BASE_URL}/pay/mp/${token}/result?status=approved`);
  if (charge.status === 'expired') return res.redirect(`${BASE_URL}/pay/mp/${token}/result?status=expired`);
  // SCRUM-1532b: al recibo, no a «Cobro vencido», que no es lo que pasó.
  if (charge.status === 'cancelled') return res.redirect(303, `/recibo/${token}`);
  if (await cobroDeFacturaAnulada(charge)) return res.status(404).send(documentNotFoundHtml()); // SCRUM-2191

  const accessToken = (charge.merchant as any)?.mpAccessToken || config.MP_ACCESS_TOKEN;
  if (!accessToken) {
    res.setHeader('Content-Type', 'text/html; charset=utf-8');
    return res.status(503).send(avisoMpHtml(MSG_MP_NO_DISPONIBLE));
  }

  try {
    // Reutilizar preferencia existente si ya la creamos antes (stored in intentId)
    let checkoutUrl: string;

    if (charge.intentId && charge.intentId.startsWith('mp_pref_')) {
      // La preferencia ya existe — reconstruir URL de checkout
      const prefId = charge.intentId.replace('mp_pref_', '');
      const isProd = process.env.NODE_ENV === 'production';
      checkoutUrl = isProd
        ? `https://www.mercadopago.com/checkout/v1/redirect?pref_id=${prefId}`
        : `https://sandbox.mercadopago.com/checkout/v1/redirect?pref_id=${prefId}`;
    } else {
      const pref = await createMpPreference({
        chargeId: charge.id, // interno: external_reference de MP, NUNCA en una URL pública
        payToken: token,     // público: back_urls (/pay/mp/:token/result)
        title: charge.concept,
        amount: Number(charge.amount),
        currency: charge.currency,
        customerName: charge.customer?.name,
        customerEmail: charge.customer?.email,
        notificationUrl: `${BASE_URL}/webhooks/mp`,
        backBaseUrl: BASE_URL,
        accessToken,
      });

      checkoutUrl = pref.checkoutUrl;

      // Guardar preferenceId para idempotencia
      await prisma.charge.update({
        where: { id: charge.id },
        data: { intentId: `mp_pref_${pref.preferenceId}` },
      });
    }

    return res.redirect(checkoutUrl);
  } catch (err: any) {
    console.error('[payMp] Error creando preferencia MP:', err?.response?.data || err?.message);
    res.setHeader('Content-Type', 'text/html; charset=utf-8');
    return res.status(502).send(avisoMpHtml(MSG_MP_SIN_CONEXION));
  }
});

/**
 * GET /pay/mp/:token/result?status=approved|rejected|pending|expired
 * Página de resultado que Mercado Pago muestra tras el pago.
 *
 * SCRUM-924 · `status` NO sale de la query string: quien manda el enlace la controla, y `/webhooks/mp`
 * (fail-closed, verificado) es quien escribe `charge.status` de verdad. Antes, un cobro `pending`
 * con `?status=approved` pintaba «¡Pago aprobado!» sin que hubiera pasado nada — el `try{}catch{}`
 * que rodeaba la consulta se tragaba cualquier fallo y seguía pintando con lo que trajera la URL.
 */
const CHARGE_STATUS_A_RESULTADO: Record<string, string> = {
  paid: 'approved',
  failed: 'rejected',
  expired: 'expired',
  pending: 'pending',
};

router.get('/mp/:token/result', async (req, res) => {
  const charge = await prisma.charge.findUnique({ where: { receiptToken: req.params.token } });
  if (!charge) return res.status(404).send(documentNotFoundHtml());

  const concept  = charge.concept;
  const amount   = formatMoneyEs(charge.amount, charge.currency); // SCRUM-1436
  const status  = CHARGE_STATUS_A_RESULTADO[charge.status] || 'pending';

  const statusMap: Record<string, { emoji: string; title: string; msg: string; color: string }> = {
    approved: { emoji: '✅', title: '¡Pago aprobado!',        msg: 'Tu pago ha sido procesado correctamente.',                  color: '#16a34a' },
    rejected: { emoji: '❌', title: 'Pago rechazado',          msg: 'El pago no pudo procesarse. Inténtalo de nuevo.',           color: '#dc2626' },
    pending:  { emoji: '⏳', title: 'Pago en proceso',         msg: 'Tu pago está siendo procesado.',                            color: '#d97706' },
    expired:  { emoji: '⚠️', title: 'Cobro vencido',           msg: 'Este cobro ha vencido. Contacta con el profesional.',       color: '#6b756f' },
  };

  const s = statusMap[status] || statusMap['pending'];

  res.setHeader('Content-Type', 'text/html; charset=utf-8');
  res.send(`<!doctype html>
<html lang="es">
<head>
  <meta charset="utf-8"/>
  <meta name="viewport" content="width=device-width,initial-scale=1"/>
  <title>${esc(s.title)} — YaQu</title>
  <link rel="stylesheet" href="/fonts/inter.css"/>
  ${etiquetaEstiloDePago(estiloDeResultadoMp(status))}
</head>
<body>
  <div class="card">
    <div class="emoji">${s.emoji}</div>
    <span class="badge">${esc(status.toUpperCase())}</span>
    <h1>${esc(s.title)}</h1>
    <p>${esc(s.msg)}</p>
    ${concept ? `<div class="amount">${esc(amount)}<br/><span class="pago-mp-concepto">${esc(concept)}</span></div>` : ''}
    <div class="footer">YaQu · Pago gestionado con Mercado Pago</div>
  </div>
</body>
</html>`);
});

export default router;
