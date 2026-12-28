// src/modules/messaging/domain/email.service.ts
import nodemailer, { type Transporter } from 'nodemailer';
import crypto from 'crypto';
import path from 'path';
import fs from 'fs';
import { PrismaClient } from '@prisma/client';
import { outboxDir, invoicesDir } from '../../../core/storage/dirs';
import { config, BASE_URL } from '../../../core/config/env';
import { ensureInvoicePdf } from '../../../lib/invoicing';
import { ensureQuoteDecisionToken } from '../../quotes/domain/quoteToken.service'; // SCRUM-95
import { renderEmailLayout, escEmail, detalleParaCorreo } from './emailLayout';
import { getEmissionMode } from '../../invoicing/domain/emission.service'; // SCRUM-2102b
import { detalleDeLaFactura } from '../../billing/app/routes/detalleDeLaFactura'; // SCRUM-1794c: la tabla de la página de pago (J2)
import { formatMoneyEs } from '../../../core/utils/utils'; // SCRUM-931: el TERCER canal, misma forma
import { unEnvioCadaVez, type ComoAcabo } from './unEnvioCadaVez'; // SCRUM-2202
import { enviarPorResend } from '../../../integrations/enviarCorreo'; // SCRUM-475: el emisor unico
// SCRUM-508: la clase de correo sale del vocabulario cerrado, no de un literal a mano.
import { CLASES_DE_CORREO, registrarEnvio } from './registroDeEnvios';
// SCRUM-1243: la constancia del fallo previo a Resend, con la misma forma que la de Resend.
// SCRUM-1299: y la del respaldo SMTP, con la misma forma que `enviarCorreo` por SMTP.
import { constanciaDeEnvio, constanciaDeFallo } from './constanciaCorreo';
import { portalUrlDelCliente } from '../../system/customerAdmin'; // SCRUM-967b
import { getLocale } from '../../../core/i18n/locales';
import { contenidoQueSeEnvia } from '../../quotes/domain/contenidoQueSeEnvia'; // SCRUM-2202
import { numeroQueImprimeElPapel } from '../../quotes/domain/revision'; // SCRUM-1444
import { fotosParaElPdf, seHaTocadoLaMarcaDeFotos } from '../../quotes/domain/fotosEnElPdf'; // SCRUM-1999
import { paramsDePresupuestoParaPdf } from '../../quotes/domain/presupuestoParaPdf';
import { corteDeEnvioACliente, type MerchantDeLaPuerta } from '../../../core/envios/puertaDeEnvio'; // SCRUM-1915
import type { ContextoDeEnvio } from './registroDeEnvios';

/**
 * SCRUM-1915 · LA PUERTA DE LOS CORREOS AL CLIENTE. Cortado (botón de emergencia apagado, cliente
 * silenciado o puerta que no se pudo leer) → fila de fallo con su motivo y una EXCEPCIÓN con el motivo
 * por mensaje: es la forma en que estos dos emisores ya dicen «no salió» (`sin_transporte`,
 * `invoice_pdf_unavailable`), y cada llamador la traduce a su error de siempre, sin texto nuevo.
 * La fila se escribe también sin transporte configurado: un corte es una decisión, no un fallo de
 * entrega, y «se pidió enviar y se cortó» es lo que hay que poder contestar después.
 */
async function puertaDelCorreo(p: {
  merchantId: number; customerId: number | null; registro: ContextoDeEnvio; toEmail: string;
  prisma: PrismaClient; merchant?: MerchantDeLaPuerta | null;
}): Promise<void> {
  const corte = await corteDeEnvioACliente(
    { merchantId: p.merchantId, customerId: p.customerId, ...(p.merchant !== undefined ? { merchant: p.merchant } : {}) },
    p.prisma,
  );
  if (!corte) return;
  await registrarEnvio({
    contexto: p.registro,
    to: p.toEmail,
    constancia: constanciaDeFallo({ code: corte, message: 'envío al cliente cortado por la puerta de envíos (SCRUM-1915)' }),
  });
  throw new Error(corte);
}

/**
 * SCRUM-1794d · añade la fila «Total» al final del desglose, SOLO en el correo (SCRUM-1794 c.24761): la página
 * de pago ya enseña «Importe a pagar». Se añade antes de vestirlo, así la fila lleva el estilo de las demás.
 * Es `Invoice.total` (base + IVA). La retención de IRPF no se resta de él: el líquido no se guarda.
 */
function conTotal(detalle: string, inv: { total: unknown; currency: string | null }): string {
  const cierre = detalle.lastIndexOf('</div>');
  if (cierre < 0) return detalle;
  const total = escEmail(formatMoneyEs(Number(inv.total), inv.currency ?? 'EUR'));
  return `${detalle.slice(0, cierre)}<div class="totals-row"><span>Total</span><span>${total}</span></div>${detalle.slice(cierre)}`;
}

/**
 * SCRUM-1794c · la tabla de líneas y el desglose, vestidos para el correo, o `''` si no hay nada que
 * pintar (sin líneas, o base + IVA no es el total: lo decide `detalleDeLaFactura`).
 *
 * La tabla es un añadido; la factura, no. Si algo falla al montarla se dice en el log y el correo sale
 * como salía: unas líneas raras no pueden dejar al cliente sin su documento.
 */
function lineasDelCorreo(inv: { id: number; total: unknown; lines: unknown; currency: string | null }): string {
  try {
    const detalle = detalleDeLaFactura(inv, null, inv.currency ?? 'EUR');
    const vestido = detalleParaCorreo(conTotal(detalle, inv));
    if (detalle && !vestido) console.error(`[correo] factura ${inv.id}: la tabla trae una etiqueta sin estilo de correo; sale sin tabla`);
    return vestido;
  } catch (e) {
    console.error(`[correo] factura ${inv.id}: no se pudo montar la tabla de líneas; sale sin tabla`, (e as { message?: string })?.message);
    return '';
  }
}

/**
 * Envía la factura al cliente con el PDF adjunto.
 * En producción usa **Resend** (HTTP API) — antes usaba nodemailer/SMTP y, sin
 * SMTP_URL, solo escribía un .eml a disco sin enviar nada (la factura no llegaba).
 * El PDF se asegura/genera bajo demanda (ensureInvoicePdf) y se adjunta en base64.
 */
export async function sendInvoiceEmail(args: {
  invoiceId: number;
  toEmail: string;
  toName?: string;
  prisma: PrismaClient;
}) {
  const { invoiceId, toEmail, toName, prisma } = args;
  const inv = await prisma.invoice.findUnique({ where: { id: invoiceId } });
  if (!inv) throw new Error('invoice_not_found');

  // Regla 24/26: J-… = justificante de cobro, el copy jamás dice "factura"
  const isJust = inv.number.startsWith('J-');

  // 🔴 SCRUM-501 · EL CONTEXTO DE LA FILA. Este emisor lo sabe todo —tiene la factura leída— y
  // es el que responde a la pregunta que motiva la tabla: «¿se le envió la factura F-2026-014 y
  // cuándo?». `kind` distingue el justificante de la factura porque el copy también lo
  // distingue (reglas 24/26) y una fila que los mezclara no podría contestarla.
  //
  // SCRUM-1243 · UNA sola constante para los DOS sitios que escriben la fila de este correo: el
  // fallo previo a Resend (abajo) y `enviarPorResend`. Dos literales iguales divergen.
  const registro = {
    merchantId: inv.merchantId,
    kind: isJust ? CLASES_DE_CORREO.justificante : CLASES_DE_CORREO.factura,
    customerId: inv.customerId ?? null,
    relatedType: 'invoice',
    relatedId: inv.id,
  };

  // SCRUM-1915 · la puerta de envíos (botón de emergencia y silencio de este cliente), ANTES de
  // preparar nada. Se lee con el MISMO cliente de base que el resto de esta función.
  await puertaDelCorreo({ merchantId: inv.merchantId, customerId: inv.customerId ?? null, registro, toEmail, prisma });

  // Asegura el PDF en disco (genera si está PENDING o se perdió) y lo lee.
  //
  // 🔴 SCRUM-1243 · EL FALLO QUE NI SIQUIERA LLEGA A RESEND TAMBIÉN DEJA FILA. Si el PDF no se puede
  // generar o leer, esto revienta ANTES de `enviarPorResend`, que es quien escribe la fila del
  // envío. Sin fila, el aviso de Cobros (SCRUM-1235) no sale: el cliente ha pagado, no tiene su
  // factura y el profesional no se entera. GO del fundador: SCRUM-1243, comentario 17582.
  //
  // ⚠️ EL DISCRIMINANTE ES EL SITIO, NO EL MENSAJE. Este `try` envuelve SOLO la preparación del
  // adjunto: el envío a Resend queda FUERA, así que su fallo no pasa por este `catch` y no se
  // escribe dos veces (la suya ya la deja `enviarPorResend`). Nada aquí mira el texto del error:
  // cualquier excepción de esta etapa deja su fila, se llame como se llame.
  //
  // ⚠️ Solo con un transporte que escriba también el «salió»: Resend y, desde SCRUM-1299, el SMTP.
  // El outbox `.eml` de dev (ni Resend ni SMTP) sigue sin escribir nada, y una fila de fallo sin su
  // «salió» se quedaría avisando para siempre.
  //
  // `registrarEnvio` no lanza ni se cuelga (SCRUM-501): la excepción que sube es la de siempre, y
  // los llamadores la siguen viendo igual.
  let pdfBase64: string;
  try {
    const { diskPath } = await ensureInvoicePdf(invoiceId, prisma);
    const leido = fs.existsSync(diskPath) ? fs.readFileSync(diskPath).toString('base64') : null;
    // SCRUM-76: tras SCRUM-72 (D3) se quitó el botón "Ver documento" → el ADJUNTO es la ÚNICA vía de
    // entrega del documento fiscal al cliente. Si no hay PDF, NO enviamos una factura mutilada en
    // silencio: fallamos RUIDOSAMENTE para que el caller (webhook/admin) lo registre y se pueda
    // reenviar tras arreglar la causa. Vale para TODAS las ramas (Resend y fallback SMTP/outbox).
    if (!leido) throw new Error('invoice_pdf_unavailable');
    pdfBase64 = leido;
  } catch (e) {
    if (config.RESEND_API_KEY || config.SMTP_URL) {
      await registrarEnvio({ contexto: registro, to: toEmail, constancia: constanciaDeFallo(e) });
    }
    throw e;
  }

  const docLabel = isJust ? 'justificante de cobro' : 'factura';
  const from = config.EMAIL_FROM;
  const subject = `Tu ${docLabel} ${inv.number}`;
  // SCRUM-1252 · el titular concuerda con el documento: «Tu factura está lista». Firmado por el
  // fundador y transcrito por el orquestador del equipo J en SCRUM-1252 c.20683, punto ②
  // (también SCRUM-1604, el mismo defecto). El justificante, masculino, no cambia.
  const heading = isJust ? `Tu ${docLabel} está listo` : `Tu ${docLabel} está lista`;
  // SCRUM-1794c · nunca en un justificante (c.22461).
  const detalle = isJust ? '' : lineasDelCorreo(inv);
  // A6.4: layout de marca compartido (emailLayout.ts)
  const html = renderEmailLayout({
    heading,
    bodyHtml: `<p style="margin:0 0 8px">Hola${toName ? ` <strong>${escEmail(toName)}</strong>` : ''},</p>
<p style="margin:0">Te adjuntamos tu ${docLabel} <strong>${escEmail(inv.number)}</strong> en PDF.</p>${detalle}`,
    // SCRUM-72 (D3): se quita el botón "Ver documento". Enlazaba al estático público
    // /invoices/*.pdf, que exponía facturas ajenas por nombre enumerable. El PDF sigue
    // viajando ADJUNTO (abajo), así que el cliente conserva su documento.
    footnote: 'Guárdalo para tus registros. Si tienes cualquier duda, responde a este correo.',
  });

  // ── Producción: Resend (HTTP API) con adjunto base64 ──────────────────────
  //
  // SCRUM-475 · el POST propio se retira y se llama al emisor único. Se usa `enviarPorResend` y NO
  // `enviarCorreo` a propósito: este emisor tiene su PROPIO respaldo debajo —el `.eml` del outbox
  // de dev (SCRUM-76)—, y delegar la política entera se lo llevaría por delante.
  //
  // 🔴 Y ahora el acuse del proveedor SALE de aquí: `acuseId` viaja al llamador. Antes la respuesta
  // era una sentencia suelta y su id se perdía, así que no había forma de volver a preguntar por
  // este envío concreto.
  if (config.RESEND_API_KEY) {
    const r = await enviarPorResend({
      to: toEmail,
      subject,
      html,
      from,
      origen: 'factura',
      timeoutMs: 15_000,
      // 🔴 SCRUM-501 · el contexto de la fila: la constante de arriba (SCRUM-1243, la misma que usa
      // el fallo previo a Resend).
      registro,
      // pdfBase64 garantizado no-null por el guard de arriba → el adjunto SIEMPRE viaja.
      adjuntos: [{ filename: `${inv.number}.pdf`, content: pdfBase64 }],
    });
    if (!r.enviado) throw new Error('no se pudo enviar la factura por email');
    return { ok: true, resend: true, acuseId: r.acuse?.id ?? null };
  }

  // ── Dev / sin RESEND: SMTP si hay SMTP_URL; si no, .eml en /public/outbox ──
  const transporter: Transporter = config.SMTP_URL
    ? nodemailer.createTransport(config.SMTP_URL)
    : nodemailer.createTransport({ streamTransport: true, newline: 'unix', buffer: true });

  // 🔴 SCRUM-1299 · EL SMTP TAMBIÉN DEJA FILA, en sus dos desenlaces y con la forma de `enviarCorreo`
  // por SMTP: éxito → `aceptado_sin_identificador` (SMTP no da acuse), fallo → `fallo_envio` y la
  // MISMA excepción sube. Sin esto, el aviso de Cobros (SCRUM-1235) no veía nunca un fallo por aquí.
  // El outbox `.eml` (sin `SMTP_URL`) queda FUERA a propósito: cambiar lo que devuelve afecta a sus
  // cuatro llamadores y es otra decisión (docs/master/SCRUM-1299.md).
  let mail: unknown;
  try {
    mail = await transporter.sendMail({
      from,
      to: toEmail,
      subject,
      // pdfBase64 garantizado no-null → el adjunto SIEMPRE viaja también en el fallback SMTP/outbox.
      attachments: [{ filename: `${inv.number}.pdf`, content: Buffer.from(pdfBase64, 'base64'), contentType: 'application/pdf' }],
      html,
    });
  } catch (e) {
    if (config.SMTP_URL) {
      await registrarEnvio({ contexto: registro, to: toEmail, constancia: constanciaDeFallo(e) });
    }
    throw e;
  }

  // SCRUM-76: streamTransport + buffer:true devuelve `message` como Buffer → el `createReadStream`
  // de antes NUNCA se ejecutaba (outbox muerto). Se escribe el Buffer directamente al .eml.
  if (Buffer.isBuffer((mail as any)?.message)) {
    const file = path.join(outboxDir, `invoice-${inv.number}.eml`);
    fs.writeFileSync(file, (mail as any).message);
    return { ok: true, eml: `/outbox/invoice-${inv.number}.eml`, smtp: false };
  }

  await registrarEnvio({ contexto: registro, to: toEmail, constancia: constanciaDeEnvio(null) });
  return { ok: true, smtp: true };
}

/** SCRUM-1999 · el PDF de ahora, por el mismo constructor que las demás puertas (relee la fila entera). */
async function rehacerPdfDelPresupuesto(prisma: PrismaClient, q: { id: number; merchantId: number }): Promise<Buffer> {
  const quote = await prisma.quote.findFirst({
    where: { id: q.id, merchantId: q.merchantId },
    include: { merchant: true, customer: true },
  });
  if (!quote) throw new Error('quote_not_found');
  const { generateQuotePdf } = await import('../../../lib/pdf');
  const pdf = await generateQuotePdf(paramsDePresupuestoParaPdf({
    quote, merchant: quote.merchant, customer: quote.customer, fotos: await fotosParaElPdf(prisma, quote),
  }));
  return fs.readFileSync(pdf.outPath);
}

/**
 * SCRUM-2202 · qué papel es, para saber si es el mismo envío. Sin la fecha de creación ni el identificador que
 * sale de ella: volver a pintar el mismo papel no lo hace otro.
 */
function huellaDelPapel(pdf: Buffer): string {
  const sinFecha = pdf.toString('latin1').replace(/\(.:\d{14}.\)|\[<[^>]*> <[^>]*>\]/g, '');
  return crypto.createHash('sha256').update(sinFecha, 'latin1').digest('hex');
}

/** Lo que contesta `sendQuoteEmail`. `repetido`: ya había salido uno igual y no se ha mandado otro (SCRUM-2202). */
export type PresupuestoEnviado = {
  ok: true; repetido?: true; resend?: true; acuseId?: string | null; eml?: string; smtp?: boolean;
};

const NO_LLEGO_A_SALIR = [
  'ERR_BAD_REQUEST', 'ECONNREFUSED', 'ENOTFOUND', 'EAI_AGAIN', 'EDNS', 'EAUTH', 'EENVELOPE',
  // Éstos también pueden llegar con el correo ya mandado (`read …`): sólo valen si el fallo fue al conectar.
  'ENETUNREACH: connect', 'EHOSTUNREACH: connect',
];

/**
 * SCRUM-2202 · ¿el fallo dice CLARAMENTE que no salió? Un «no» del proveedor (4xx, menos el 408, que es un
 * plazo vencido) o no haber llegado a hablar con él. Todo lo demás es «no se sabe», que es el lado que no
 * manda dos: el mismo criterio que `desenlaceDeMeta`.
 */
function comoFalloElCorreo(motivo: string | null): ComoAcabo {
  // `constanciaDeFallo` escribe «código: mensaje», o sólo el código.
  const codigo = NO_LLEGO_A_SALIR.find((c) => motivo === c || motivo?.startsWith(`${c}: `) || motivo?.startsWith(`${c} `));
  if (!codigo || (codigo === 'ERR_BAD_REQUEST' && motivo?.includes('408'))) return 'sin_respuesta';
  return 'no_salio';
}

/**
 * A2.3 — Envía el PRESUPUESTO al cliente por email (Resend): asunto con el
 * número por merchant (A1.2), botón al enlace público /pay/quote/:token (donde
 * firma/acepta) y el PDF adjunto si está en disco (fs de Railway es efímero:
 * el link es lo fiable, el adjunto es bonus).
 */
export async function sendQuoteEmail(args: { quoteId: number; prisma: PrismaClient }): Promise<PresupuestoEnviado> {
  const { quoteId, prisma } = args;
  const quote = await prisma.quote.findUnique({
    where: { id: quoteId },
    include: {
      // SCRUM-2202 · enteros: todo lo que imprime el papel cuenta para saber si es el mismo envío.
      merchant: true,
      customer: true,
    },
  });
  if (!quote) throw new Error('quote_not_found');
  const toEmail = quote.customer?.email;
  if (!toEmail) throw new Error('customer_missing_email');

  // SCRUM-501 · el presupuesto también deja fila, con su cliente y su documento. SCRUM-1299: UNA
  // constante para los sitios que la escriben (Resend, el respaldo SMTP y, SCRUM-1915, el corte).
  const registro = {
    merchantId: quote.merchantId,
    kind: CLASES_DE_CORREO.presupuesto,
    customerId: quote.customerId ?? null,
    relatedType: 'quote',
    relatedId: quote.id,
  };

  // SCRUM-1915 · la puerta de envíos, ANTES de preparar nada. El merchant ya viene leído con `flags`.
  await puertaDelCorreo({
    merchantId: quote.merchantId, customerId: quote.customerId ?? null, registro, toEmail, prisma,
    merchant: quote.merchant,
  });

  const business = quote.merchant?.legalName || quote.merchant?.name || 'Tu proveedor';
  // SCRUM-1444 · el número del PAPEL que este correo lleva adjunto: una revisión es `#12.1`, no `#12`.
  const displayNum = `#${numeroQueImprimeElPapel(quote)}`;
  const nombreDelPdf = `presupuesto-${numeroQueImprimeElPapel(quote)}.pdf`;
  // SCRUM-931 · el TERCER canal. El ticket hablaba de WhatsApp, pero el mismo presupuesto sale
  // también por correo, y salía con el mismo `419.87 EUR` — y en el sitio más visible del mensaje
  // (26 px, negrita, centrado). Arreglar sólo WhatsApp habría movido la divergencia de canal.
  const total = formatMoneyEs(quote.total, quote.currency);
  const presupuestos = getLocale(quote.merchant?.country).quotePlural.toLowerCase();
  // SCRUM-2102b · negocio que no factura ni cobra por YaQu (modo `receipt`): el correo no nombra pagos ni cobro.
  const sinCobro = !!quote.merchant && getEmissionMode(quote.merchant) === 'receipt';
  // SCRUM-2202 · un envío cada vez. La llave del enlace se prepara DENTRO: sólo lo hace el que manda.
  // El papel guardado se lee aquí, una vez: el que se compara es el que se adjunta, y sin él es otro correo.
  // Si se va a rehacer no se mira el guardado, que lo cambia el propio envío: lo que dirá ya va en `contenidoQueSeEnvia`.
  let pdfGuardado: Buffer | null = null;
  try { pdfGuardado = fs.readFileSync(path.join(invoicesDir, `QUOTE-${quote.id}.pdf`)); } catch { /* sin adjunto */ }
  const papel = seHaTocadoLaMarcaDeFotos(quote.docFields) ? 'se rehace' : pdfGuardado && huellaDelPapel(pdfGuardado);
  const envio = await unEnvioCadaVez<PresupuestoEnviado | Error>({
    merchantId: quote.merchantId, tipo: 'presupuesto_correo', documentoId: quote.id, destino: toEmail,
    contenido: [sinCobro, presupuestos, papel, await contenidoQueSeEnvia(prisma, quote)],
  }, async (empiezaASalir) => {
    // SCRUM-95: token opaco (Quote.decisionToken), NUNCA el id — sexta puerta de la
    // misma fuga (SCRUM-72/74/85/87/90).
    const decisionToken = await ensureQuoteDecisionToken(quoteId, prisma);
    const payUrl = `${BASE_URL}/pay/quote/${decisionToken}`;
    // SCRUM-967b · el portal del cliente, que hasta aquí no viajaba en ningún envío. Va en el CORREO
    // porque llega a un solo destinatario —el propio cliente—; en la página del presupuesto NO va,
    // que contesta a cualquiera que tenga su enlace. Texto firmado: docs/microcopy/2026-09-21-SCRUM-967-*.
    // Best-effort: el presupuesto importa más que su enlace de portal. Si no hay token, no hay frase.
    const portalUrl = quote.customerId
      ? await portalUrlDelCliente(quote.merchantId, quote.customerId).catch(() => null)
      : null;

    // PDF adjunto solo si sigue en disco. SCRUM-72: la ruta se deriva de la constante
    // `invoicesDir` + el nombre CANÓNICO del generador (QUOTE-<id>.pdf), NO del string de
    // `quote.pdfUrl` — que ahora apunta al endpoint auth y antes al estático. Derivarlo del
    // string rompía el adjunto en silencio al cambiar el esquema.
    //
    // SCRUM-1999 · si se ha puesto o quitado «con fotos», el de disco puede ser de ANTES del cambio: se rehace.
    // Si no se puede rehacer, el correo va sin adjunto (el enlace es lo fiable), nunca con el papel viejo.
    let pdfBase64: string | null = null;
    if (seHaTocadoLaMarcaDeFotos(quote.docFields)) {
      try {
        pdfBase64 = (await rehacerPdfDelPresupuesto(prisma, quote)).toString('base64');
      } catch (e: any) {
        console.error('[sendQuoteEmail] no se pudo rehacer el PDF; el correo va sin adjunto:', e?.message || e);
      }
    } else {
      pdfBase64 = pdfGuardado?.toString('base64') ?? null;
    }

    const subject = `Tu presupuesto ${displayNum} de ${business}`;
    // A6.4: layout de marca compartido (emailLayout.ts). El importe va en tinta
    // (Regla del Importe), nunca en verde.
    const html = renderEmailLayout({
      heading: 'Tu presupuesto está listo',
      bodyHtml: `<p style="margin:0 0 8px">Hola${quote.customer?.name ? ` <strong>${escEmail(quote.customer.name)}</strong>` : ''},</p>
<p style="margin:0 0 14px"><strong>${escEmail(business)}</strong> te ha preparado el presupuesto <strong>${escEmail(displayNum)}</strong>.</p>
<p style="margin:0;text-align:center;font-size:26px;font-weight:800;color:#0f1c17;letter-spacing:-.02em">${escEmail(total)}</p>`,
      ctaLabel: 'Ver y firmar presupuesto',
      ctaUrl: payUrl,
      bajoElBotonHtml: portalUrl
        ? `Todos tus ${escEmail(presupuestos)}${sinCobro ? '' : ' y pagos'} con ${escEmail(business)} están en <a href="${portalUrl}" style="color:#15803d">tu portal de cliente</a>.`
        : undefined,
      footnote: 'Podrás revisarlo, firmarlo con el dedo desde el móvil o hacer preguntas.',
      sinCobro,
    });

    // SCRUM-475 · emisor único, y el acuse sale hacia el llamador. Mismo motivo que en la factura
    // para usar `enviarPorResend`: debajo vive el respaldo propio del outbox de dev.
    if (config.RESEND_API_KEY) {
      empiezaASalir();
      const r = await enviarPorResend({
        to: toEmail,
        subject,
        html,
        origen: 'presupuesto',
        timeoutMs: 15_000,
        // SCRUM-501 · la constante de arriba (SCRUM-1299, la misma que usa el respaldo SMTP).
        registro,
        // En el presupuesto el adjunto es best-effort: el CTA al enlace /pay/quote es la vía fiable.
        adjuntos: pdfBase64
          ? [{ filename: nombreDelPdf, content: pdfBase64 }]
          : undefined,
      });
      if (!r.enviado) {
        return { como: comoFalloElCorreo(r.constancia.motivo), resultado: new Error('no se pudo enviar el presupuesto por email') };
      }
      return { como: 'salio', resultado: { ok: true, resend: true, acuseId: r.acuse?.id ?? null } };
    }

    // 🔴 SCRUM-1558 · EN PRODUCCIÓN, UN `.eml` EN DISCO NO ES UN ENVÍO. Sin Resend ni SMTP, lo de
    // abajo escribe el correo en el outbox y devuelve `ok`, y la pantalla decía «enviado» de un
    // presupuesto que no había salido. La variable que falta es la CONDICIÓN; la decisión de contar
    // un fichero como un envío es de este código. Fuera de producción el outbox sigue igual.
    if (config.NODE_ENV === 'production' && !config.SMTP_URL) {
      await registrarEnvio({
        contexto: registro,
        to: toEmail,
        constancia: constanciaDeFallo({ code: 'sin_transporte', message: 'no hay transporte configurado' }),
      });
      throw new Error('sin_transporte');
    }

    // Dev sin Resend: SMTP o .eml a outbox (mismo patrón que sendInvoiceEmail)
    const transporter: Transporter = config.SMTP_URL
      ? nodemailer.createTransport(config.SMTP_URL)
      : nodemailer.createTransport({ streamTransport: true, newline: 'unix', buffer: true });
    // 🔴 SCRUM-1299 · el SMTP deja fila en sus dos desenlaces, igual que en `sendInvoiceEmail`. El
    // outbox `.eml` queda fuera, por el mismo motivo.
    let mail: unknown;
    empiezaASalir();
    try {
      mail = await transporter.sendMail({
        from: config.EMAIL_FROM,
        to: toEmail,
        subject,
        html,
        // SCRUM-76 (defecto 2): el fallback también adjunta el PDF si está en disco — antes salía SIN
        // adjunto, incoherente con el path Resend. En el presupuesto el adjunto es best-effort: el CTA
        // al enlace /pay/quote es la vía fiable de entrega, así que aquí NO se falla si el PDF no está.
        attachments: pdfBase64
          ? [{ filename: nombreDelPdf, content: Buffer.from(pdfBase64, 'base64'), contentType: 'application/pdf' }]
          : [],
      });
    } catch (e) {
      if (config.SMTP_URL) {
        await registrarEnvio({ contexto: registro, to: toEmail, constancia: constanciaDeFallo(e) });
      }
      return { como: comoFalloElCorreo(constanciaDeFallo(e).motivo), resultado: e instanceof Error ? e : new Error(String(e)) };
    }
    // SCRUM-76: Buffer directo al .eml (mismo fix que sendInvoiceEmail; el createReadStream estaba muerto).
    if (Buffer.isBuffer((mail as any)?.message)) {
      const file = path.join(outboxDir, `quote-${quote.id}.eml`);
      fs.writeFileSync(file, (mail as any).message);
      return { como: 'salio', resultado: { ok: true, eml: `/outbox/quote-${quote.id}.eml`, smtp: false } };
    }
    await registrarEnvio({ contexto: registro, to: toEmail, constancia: constanciaDeEnvio(null) });
    return { como: 'salio', resultado: { ok: true, smtp: true } };
  }, prisma);
  if (envio.repetido) {
    if (envio.elPrimero === 'salio') return { ok: true, repetido: true };
    throw new Error('envio_repetido');
  }
  if (envio.resultado instanceof Error) throw envio.resultado;
  return envio.resultado;
}
