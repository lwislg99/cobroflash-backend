// src/modules/messaging/domain/merchantNotifications.ts
// Notificaciones por email al merchant: pago recibido, presupuesto aceptado.
// SCRUM-475 · Resend o SMTP, pero la decisión ya no vive aquí: la toma el emisor único
// (`integrations/enviarCorreo.ts`), que además DEVUELVE el acuse del proveedor.
import { enviarCorreo, ResultadoCorreo, resultadoSinDestino } from '../../../integrations/enviarCorreo';
// SCRUM-508: la clase de correo sale del vocabulario cerrado, no de un literal a mano.
import { CLASES_DE_CORREO } from './registroDeEnvios';
// SCRUM-1212: el modo de emisión se LEE de la fuente única; este módulo no decide nada fiscal.
import type { ModoVisible } from '../../invoicing/domain/modoVisible';
import { formatMoneyEs } from '../../../core/utils/utils'; // SCRUM-1288c: el dinero del correo, en es-ES como el resto

// 🔴 SIGUE LANZANDO CUANDO NO SALE, Y ES DELIBERADO (SCRUM-475).
//
// Antes el `axios.post` lanzaba ante un error HTTP, y de eso dependía el control de flujo de sus
// llamadores. Devolver un resultado sin lanzar habría roto DOS cosas en silencio:
//   · los `.catch()` de los llamadores quedarían muertos — un fallo dejaría de registrarse;
//   · sus TRES llamadores usan `.catch()` para registrar el fallo, y sin excepción no registran
//     nada: el correo al merchant se perdería sin dejar rastro.
// Esta fase unifica el EMISOR y rescata el ACUSE; cambiar la semántica de fallo de cinco módulos
// es otra cosa y no se cuela aquí de tapadillo.
// SCRUM-508 · `merchantId` entra por parámetro para poder dejar fila, y por eso sube por las tres
// firmas exportadas hasta sus cuatro rutas: este emisor solo recibía el CORREO del profesional, y un
// correo no identifica una cuenta. Es el único de los cinco que obligó a tocar llamadores de fuera.
// **Sigue lanzando** cuando no sale: sus llamadores registran el fallo por la excepción.
async function sendEmail(
  merchantId: number, to: string, subject: string, html: string,
): Promise<ResultadoCorreo> {
  if (!to || !to.includes('@')) return resultadoSinDestino();
  const r = await enviarCorreo({
    to, subject, html, origen: 'merchantNotifications',
    // Van AL PROFESIONAL —le pagaron, le aceptaron un presupuesto—, así que `customerId` es nulo:
    // el cliente es de quien SE HABLA, no a quien se escribe.
    registro: { merchantId, kind: CLASES_DE_CORREO.avisoAlProfesional },
  });
  if (!r.enviado) throw new Error(`no se pudo enviar el email (${r.motivo || 'desconocido'})`);
  return r;
}

// ── Pago recibido ──────────────────────────────────────────────────────────
export async function sendMerchantPaymentEmail(params: {
  merchantId: number;
  merchantEmail: string;
  merchantName: string;
  customerName: string;
  // SCRUM-1288d: llega como TEXTO («1234.5», el `.toString()` de quien llama) y el correo lo pegaba
  // a la moneda: «1234.5 EUR». `formatMoneyEs` acepta texto, así que el formato se pone aquí.
  amount: string;
  currency: string;
  invoiceNumber?: string | null;
}): Promise<ResultadoCorreo> {
  const { merchantEmail, merchantName, customerName, amount, currency, invoiceNumber } = params;
  const importe = formatMoneyEs(amount, currency);

  const subject = `💰 Pago recibido: ${importe} de ${customerName}`;
  const html = `
<div style="font-family:system-ui,sans-serif;max-width:520px;margin:0 auto;color:#0f172a">
  <div style="background:#0f172a;padding:20px 24px;border-radius:12px 12px 0 0">
    <span style="color:#22c55e;font-weight:800;font-size:18px">YaQu</span>
  </div>
  <div style="background:#f8fafc;padding:24px;border-radius:0 0 12px 12px;border:1px solid #e2e8f0;border-top:none">
    <h2 style="margin:0 0 8px;font-size:20px;font-weight:800;color:#0f172a">💰 ¡Pago recibido!</h2>
    <p style="color:#475569;margin:0 0 20px;font-size:15px">
      <strong>${customerName}</strong> ha realizado un pago.
    </p>
    <div style="background:#fff;border-radius:10px;padding:16px 18px;border:1px solid #e2e8f0;margin-bottom:20px">
      <div style="display:flex;justify-content:space-between;margin-bottom:8px">
        <span style="color:#64748b;font-size:13px">Importe</span>
        <span style="font-weight:800;font-size:18px;color:#16a34a">${importe}</span>
      </div>
      <div style="display:flex;justify-content:space-between;margin-bottom:8px">
        <span style="color:#64748b;font-size:13px">Cliente</span>
        <span style="font-weight:600;font-size:14px">${customerName}</span>
      </div>
      ${invoiceNumber ? `<div style="display:flex;justify-content:space-between">
        <span style="color:#64748b;font-size:13px">Factura</span>
        <span style="font-weight:600;font-size:14px">${invoiceNumber}</span>
      </div>` : ''}
    </div>
    <p style="color:#94a3b8;font-size:12px;margin:0">
      Este email fue enviado a ${merchantName}.<br/>
      Para desactivarlo ve a <strong>YaQu → Configuración → Notificaciones</strong>.
    </p>
  </div>
</div>`;

  // SCRUM-477: se DEVUELVE el resultado en vez de tragarlo con un `console.error` que no decía
  // PARA QUIÉN era —y que además no se disparaba cuando `sendEmail` devolvía el fallo sin lanzar—.
  // Quien llama lo pasa por `conConstancia`, que anota los dos canales con identidad.
  return sendEmail(params.merchantId, merchantEmail, subject, html);
}

// ── Presupuesto aceptado ───────────────────────────────────────────────────
export async function sendMerchantQuoteAcceptedEmail(params: {
  merchantId: number;
  merchantEmail: string;
  merchantName: string;
  customerName: string;
  quoteId: number;
  // SCRUM-1288d: llega como TEXTO («1234.50», el `toFixed(2)` de quien llama); se formatea aquí.
  total: string;
  currency: string;
  /**
   * SCRUM-1212 · OBLIGATORIO, y a propósito sin valor por defecto: quien llame tiene que decir en
   * qué modo emite este merchant (`modoEmisionVisible`). Con él fuera de `fiscal`/`demo` —ES real
   * con `INVOICING_ES_ENABLED` en OFF, o modo desconocido— NO se pinta «Ya puedes emitir la
   * factura.»: no es cierto (regla 24). Mismo criterio y mismo fallo cerrado que
   * `facturaFiscalDisponible()` en el panel (SCRUM-905/1160). Se OCULTA, no se reescribe.
   */
  modoEmision: ModoVisible;
}): Promise<ResultadoCorreo> {
  const { merchantEmail, merchantName, customerName, quoteId, total, currency } = params;
  const puedeEmitirFactura = params.modoEmision === 'fiscal' || params.modoEmision === 'demo';

  const subject = `✅ Presupuesto #${quoteId} aceptado por ${customerName}`;
  const html = `
<div style="font-family:system-ui,sans-serif;max-width:520px;margin:0 auto;color:#0f172a">
  <div style="background:#0f172a;padding:20px 24px;border-radius:12px 12px 0 0">
    <span style="color:#22c55e;font-weight:800;font-size:18px">YaQu</span>
  </div>
  <div style="background:#f8fafc;padding:24px;border-radius:0 0 12px 12px;border:1px solid #e2e8f0;border-top:none">
    <h2 style="margin:0 0 8px;font-size:20px;font-weight:800;color:#0f172a">✅ Presupuesto aceptado</h2>
    <p style="color:#475569;margin:0 0 20px;font-size:15px">
      <strong>${customerName}</strong> ha aceptado el presupuesto <strong>#${quoteId}</strong>.
    </p>
    <div style="background:#fff;border-radius:10px;padding:16px 18px;border:1px solid #e2e8f0;margin-bottom:20px">
      <div style="display:flex;justify-content:space-between;margin-bottom:8px">
        <span style="color:#64748b;font-size:13px">Presupuesto</span>
        <span style="font-weight:600;font-size:14px">#${quoteId}</span>
      </div>
      <div style="display:flex;justify-content:space-between;margin-bottom:8px">
        <span style="color:#64748b;font-size:13px">Cliente</span>
        <span style="font-weight:600;font-size:14px">${customerName}</span>
      </div>
      <div style="display:flex;justify-content:space-between">
        <span style="color:#64748b;font-size:13px">Total</span>
        <span style="font-weight:800;font-size:18px;color:#16a34a">${formatMoneyEs(total, currency)}</span>
      </div>
    </div>
    <p style="color:#64748b;font-size:13px;margin:0 0 4px">
      El cliente ha aceptado el presupuesto.${puedeEmitirFactura ? ' Ya puedes emitir la factura.' : ''}
    </p>
    <p style="color:#94a3b8;font-size:12px;margin:0">
      Para desactivarlo ve a <strong>YaQu → Configuración → Notificaciones</strong>.
    </p>
  </div>
</div>`;

  // SCRUM-477: igual que el de pago — el resultado sale, y la constancia la deja quien llama.
  return sendEmail(params.merchantId, merchantEmail, subject, html);
}

// ── ENT-2: un admin aprobó el presupuesto → avisar al técnico que lo creó ──
export async function sendTechQuoteApprovedEmail(params: {
  merchantId: number;
  techEmail: string;
  techName: string;
  quoteId: number | string; // el número que se lee, con su revisión: «12.1» (SCRUM-1444k)
  customerName: string;
  // SCRUM-1288c: llega el NÚMERO, no un texto ya hecho. Quien llamaba pasaba `toFixed(2)` y el correo
  // decía «1234.50 EUR»; ahora el formato lo pone aquí el formateador de la casa: «1.234,50 €».
  total: number;
  currency: string;
}): Promise<ResultadoCorreo> {
  const { techEmail, techName, quoteId, customerName, total, currency } = params;
  // SCRUM-477: esto era `return;` a secas — sin correo del técnico no se mandaba nada Y NO QUEDABA
  // RASTRO de que no se mandó. El tipo obligó a decirlo: `sin_destino` es un dato, no un hueco.
  if (!techEmail) return resultadoSinDestino();

  const subject = `✅ Tu presupuesto #${quoteId} fue aprobado`;
  const html = `
<div style="font-family:system-ui,sans-serif;max-width:520px;margin:0 auto;color:#0f172a">
  <div style="background:#0f172a;padding:20px 24px;border-radius:12px 12px 0 0">
    <span style="color:#22c55e;font-weight:800;font-size:18px">YaQu</span>
  </div>
  <div style="background:#f8fafc;padding:24px;border-radius:0 0 12px 12px;border:1px solid #e2e8f0;border-top:none">
    <h2 style="margin:0 0 8px;font-size:20px;font-weight:800;color:#0f172a">✅ Presupuesto aprobado</h2>
    <p style="color:#475569;margin:0 0 20px;font-size:15px">
      Hola ${techName || ''} 👋 Un administrador ha aprobado tu presupuesto <strong>#${quoteId}</strong>. Ya puedes enviárselo al cliente.
    </p>
    <div style="background:#fff;border-radius:10px;padding:16px 18px;border:1px solid #e2e8f0;margin-bottom:20px">
      <div style="display:flex;justify-content:space-between;margin-bottom:8px">
        <span style="color:#64748b;font-size:13px">Presupuesto</span>
        <span style="font-weight:600;font-size:14px">#${quoteId}</span>
      </div>
      <div style="display:flex;justify-content:space-between;margin-bottom:8px">
        <span style="color:#64748b;font-size:13px">Cliente</span>
        <span style="font-weight:600;font-size:14px">${customerName}</span>
      </div>
      <div style="display:flex;justify-content:space-between">
        <span style="color:#64748b;font-size:13px">Total</span>
        <span style="font-weight:800;font-size:18px;color:#16a34a">${formatMoneyEs(total, currency)}</span>
      </div>
    </div>
    <p style="color:#64748b;font-size:13px;margin:0">
      Entra en <strong>YaQu → Presupuestos</strong> y pulsa "Enviar por WhatsApp".
    </p>
  </div>
</div>`;

  // SCRUM-477: ídem. El técnico también tiene derecho a que su aviso perdido deje rastro.
  return sendEmail(params.merchantId, techEmail, subject, html);
}
