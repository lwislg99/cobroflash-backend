// A6.4 — Layout compartido de email: la MISMA marca en todos los correos
// (magic link, invitación, presupuesto, justificante/factura…).
// Email-safe: una sola columna, estilos inline, sin fuentes externas ni
// imágenes remotas (los clientes de correo las bloquean). Un email cutre
// delata al producto; este no lo es.
//
// SCRUM-877: los tres enlaces del pie salían con el dominio ESCRITO A PELO, así que no seguían a
// `PUBLIC_BASE_URL` — la raíz que el resto del sistema usa para todo lo que manda al cliente
// (`env.ts:211`). Ahora salen de `BASE_URL`, que es esa misma variable con nombre corto. El TEXTO
// del pie no cambia: sólo la raíz de la URL.
import { BASE_URL } from '../../../core/config/env';

const BRAND = '#16a34a';
const BRAND_DARK = '#15803d';
const INK = '#0f1c17';
const BODY = '#3f4a45';
const MUTED = '#6b756f';
const BG = '#f6f7f5';
const BORDER = '#e7e9e5';

/** Escape mínimo para interpolar nombres/asuntos en el HTML del email. */
export function escEmail(s: unknown): string {
  return String(s ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

export interface EmailLayoutOpts {
  /** Encabezado corto dentro de la tarjeta (p. ej. "Tu presupuesto está listo"). */
  heading?: string;
  /** Contenido en HTML (párrafos <p>). El layout pone tipografía y colores base. */
  bodyHtml: string;
  /** CTA única (Regla de Una Sola Voz): botón verde de marca. */
  ctaLabel?: string;
  ctaUrl?: string;
  /** Línea pequeña bajo el CTA (p. ej. caducidad del enlace). */
  footnote?: string;
  /** SCRUM-967b · párrafo en HTML (ya escapado por quien llama) entre el CTA y la nota. Opcional:
   *  sin él, el correo sale byte a byte igual que antes. */
  bajoElBotonHtml?: string;
  /** SCRUM-2102b · el negocio no factura ni cobra por YaQu (modo `receipt`): el pie no nombra el cobro.
   *  Opcional: sin él, el correo sale byte a byte igual que antes. */
  sinCobro?: boolean;
}

// ── SCRUM-1794c · la tabla de líneas de la factura, vestida para el correo ─────────────────────
const FUENTE = "font-family:-apple-system,'Segoe UI',Roboto,Helvetica,Arial,sans-serif";
const CABECERA = `${FUENTE};font-size:12px;line-height:1.4;font-weight:600;color:${MUTED};padding:4px;border-bottom:1px solid ${BORDER}`;
const CELDA = `${FUENTE};font-size:13px;line-height:1.4;color:${INK};padding:6px 4px;border-bottom:1px solid ${BORDER};vertical-align:top`;
const PIE = `${FUENTE};font-size:13px;line-height:1.4;padding:3px 4px`;
// Concepto · Cant. · Importe. Con `table-layout:fixed` el concepto se queda lo que sobra y parte
// línea: a 360 px no hay desplazamiento lateral.
const COLUMNAS = [
  'text-align:left;overflow-wrap:break-word;word-break:break-word',
  'width:44px;text-align:right;overflow-wrap:break-word;word-break:break-word',
  'width:96px;text-align:right;white-space:nowrap',
];
const COLUMNAS_DEL_PIE = [
  `text-align:left;color:${MUTED}`,
  `text-align:right;white-space:nowrap;font-weight:600;color:${BODY}`,
];

/**
 * Viste para el correo el HTML de `detalleDeLaFactura` (SCRUM-1794b), que trae CLASES: Gmail y Outlook
 * las ignoran, así que cada celda lleva aquí su estilo EN LÍNEA. Las filas del desglose (`div` con dos
 * `span`, que la página alinea con flex) pasan a filas de tabla, porque Outlook no entiende flex.
 *
 * Lista CERRADA de etiquetas: si aparece una que no está (una clase renombrada, una columna de más),
 * devuelve `''` y el correo sale como antes de tener tabla, nunca con la tabla a medio vestir. Que eso
 * no pase en silencio lo sujeta `tests/scrum1794c-correo-con-lineas.test.mjs` (④).
 *
 * Partir por `<` es seguro porque el texto de la factura llega ya escapado: un `<` es siempre etiqueta.
 */
export function detalleParaCorreo(html: string): string {
  const [antes, ...trozos] = html.split('<');
  let salida = antes;
  let columna = 0;
  let enFilaDelPie = false;
  for (const trozo of trozos) {
    const fin = trozo.indexOf('>');
    const etiqueta = trozo.slice(0, fin);
    let nueva: string | null = null;
    switch (etiqueta) {
      case 'table class="lines-table"':
        nueva = 'table width="100%" cellpadding="0" cellspacing="0" style="width:100%;table-layout:fixed;border-collapse:collapse;margin:16px 0 6px"';
        break;
      case 'div class="totals-block"':
        nueva = 'table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="width:100%;border-collapse:collapse"';
        break;
      case 'tr':
        columna = 0;
        nueva = 'tr';
        break;
      case 'div class="totals-row"':
        columna = 0;
        enFilaDelPie = true;
        nueva = 'tr';
        break;
      case 'th':
      case 'td': {
        const ancho = COLUMNAS[columna++];
        if (ancho) nueva = `${etiqueta} style="${etiqueta === 'th' ? CABECERA : CELDA};${ancho}"`;
        break;
      }
      case 'span': {
        const estilo = COLUMNAS_DEL_PIE[columna++];
        if (enFilaDelPie && estilo) nueva = `td style="${PIE};${estilo}"`;
        break;
      }
      case '/span':
        nueva = '/td';
        break;
      case '/div':
        nueva = enFilaDelPie ? '/tr' : '/table';
        enFilaDelPie = false;
        break;
      case 'thead': case '/thead': case 'tbody': case '/tbody': case '/tr': case '/th': case '/td': case '/table':
        nueva = etiqueta;
        break;
    }
    if (nueva === null) return '';
    salida += `<${nueva}${trozo.slice(fin)}`;
  }
  return salida;
}

/** Envuelve el contenido en la plantilla de marca. Devuelve el HTML completo. */
export function renderEmailLayout(opts: EmailLayoutOpts): string {
  const cta =
    opts.ctaUrl && opts.ctaLabel
      ? `<table role="presentation" cellpadding="0" cellspacing="0" style="margin:26px auto 6px"><tr><td style="border-radius:999px;background:${BRAND}">
           <a href="${opts.ctaUrl}" style="display:inline-block;padding:13px 30px;border-radius:999px;background:${BRAND};color:#ffffff;font-weight:700;font-size:15px;text-decoration:none">${opts.ctaLabel}</a>
         </td></tr></table>
         <p style="margin:0 0 6px;text-align:center;font-size:12px;color:${MUTED};word-break:break-all">Si el botón no funciona, copia este enlace:<br/><a href="${opts.ctaUrl}" style="color:${BRAND_DARK}">${opts.ctaUrl}</a></p>`
      : '';

  return `<!doctype html>
<html lang="es">
<body style="margin:0;padding:0;background:${BG}">
  <div style="display:none;max-height:0;overflow:hidden">&nbsp;</div>
  <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:${BG};padding:28px 12px">
    <tr><td align="center">
      <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:560px">
        <!-- Cabecera de marca -->
        <tr><td style="padding:0 6px 14px">
          <table role="presentation" cellpadding="0" cellspacing="0"><tr>
            <td style="width:34px;height:34px;border-radius:50%;background:${BRAND};color:#ffffff;font-family:-apple-system,'Segoe UI',Roboto,Helvetica,Arial,sans-serif;font-weight:800;font-size:13px;text-align:center;vertical-align:middle">YQ</td>
            <td style="padding-left:9px;font-family:-apple-system,'Segoe UI',Roboto,Helvetica,Arial,sans-serif;font-weight:800;font-size:19px;color:${INK}">YaQu</td>
          </tr></table>
        </td></tr>
        <!-- Tarjeta -->
        <tr><td style="background:#ffffff;border:1px solid ${BORDER};border-radius:16px;padding:28px 26px;font-family:-apple-system,'Segoe UI',Roboto,Helvetica,Arial,sans-serif;color:${BODY};font-size:14.5px;line-height:1.6">
          ${opts.heading ? `<h1 style="margin:0 0 14px;font-size:19px;line-height:1.3;color:${INK};letter-spacing:-.01em">${opts.heading}</h1>` : ''}
          ${opts.bodyHtml}
          ${cta}
          ${opts.bajoElBotonHtml ? `<p style="margin:16px 0 0;text-align:center;font-size:13.5px;color:${BODY}">${opts.bajoElBotonHtml}</p>` : ''}
          ${opts.footnote ? `<p style="margin:16px 0 0;font-size:12.5px;color:${MUTED}">${opts.footnote}</p>` : ''}
        </td></tr>
        <!-- Pie -->
        <tr><td style="padding:16px 6px 0;text-align:center;font-family:-apple-system,'Segoe UI',Roboto,Helvetica,Arial,sans-serif;font-size:12px;color:${MUTED}">
          Enviado con <a href="${BASE_URL}" style="color:${BRAND_DARK};text-decoration:none;font-weight:600">YaQu</a> — ${opts.sinCobro ? 'presupuestos y firma por WhatsApp' : 'presupuestos, firma y cobro por WhatsApp'}<br/>
          <a href="${BASE_URL}/privacidad" style="color:${MUTED}">Privacidad</a> · <a href="${BASE_URL}/terminos" style="color:${MUTED}">Términos</a>
        </td></tr>
      </table>
    </td></tr>
  </table>
</body>
</html>`;
}
