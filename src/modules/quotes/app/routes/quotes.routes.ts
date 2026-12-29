// src/modules/quotes/app/routes/quotes.routes.ts
import { Router, type Response } from 'express';
import { prisma } from '../../../../core/db/prisma';
import {
  CreateQuoteSchema,
  type QuoteTier,
} from '../../../../core/validation/schemas';
import { calcTotal, formatMoneyEs, normalizePhone, parseToken, type QuoteLine } from '../../../../core/utils/utils';
import { getLocale } from '../../../../core/i18n/locales'; // SCRUM-647
import { rateLimit } from '../../../../core/http/rateLimit';

/**
 * El total de un TIER (Good/Better/Best).
 *
 * 🔴 SCRUM-655 · ERA UNA SEGUNDA COPIA DE `calcTotal`, con la misma aritmética escrita otra vez.
 * Lo destapó el compilador al hacer opcionales `qty`/`price` para las cabeceras de apartado: esta
 * copia se habría quedado sumando `undefined` —o sea `NaN`— mientras la de `utils` ya sabía
 * saltarse las cabeceras. Dos copias del mismo total divergen; ésta ahora DELEGA.
 * (Hallazgo dentro de la misma zona, arreglado aquí por regla 37: bloqueaba la tarea y cabe.)
 */
function calcTierTotal(lines: QuoteLine[]): number {
  return calcTotal(lines);
}
import { sendWhatsAppText } from '../../../../integrations/whatsapp';
import { notifyMerchantAlert } from '../../../../integrations/whatsappNotifications';
import { resolveBillingPlan, distributeStageAmounts, validateCustomBillingPlan, type BillingStage } from '../../domain/billingPlan';
import { tramosDelPlan } from '../../domain/facturasQueValen'; // SCRUM-2195
import { rectificadasEntre } from '../../domain/facturasQueValen.repo';
import { allocateQuoteNumber, displayQuoteNumber } from '../../domain/quoteNumber.service';
import { numeroVisibleDelPresupuesto } from '../../domain/revision'; // SCRUM-1444c
import { isQuoteExpired } from '../../domain/expire.service';
import { getSession } from '../../../auth/domain/auth.service';

// Lee el teamMemberId de la sesión (si hay cookie válida) para atribuir el creador.
async function getCreatorTeamMemberId(req: any): Promise<number | null> {
  try {
    const match = String(req.headers.cookie || '').match(/pf_session=([^;]+)/);
    if (!match) return null;
    const session = await getSession(decodeURIComponent(match[1]));
    return session?.teamMemberId ?? null;
  } catch {
    return null;
  }
}

import { generateQuotePdf } from '../../../../lib/pdf';
import { sendInvoicePaymentRequest } from '../../../billing/domain/invoiceWhatsApp.service';
import { recordCustomerEvent } from '../../../system/customerEvents.service';
import { allocateInvoiceNumber } from '../../../invoicing/domain/invoiceNumber.service';
import { getEmissionMode } from '../../../invoicing/domain/emission.service'; // SCRUM-1027
import { crearFacturaEmitida } from '../../../invoicing/domain/crearFacturaEmitida'; import { formasDePagoACongelar } from '../../../invoicing/domain/formasDePagoACongelar'; // SCRUM-729 · SCRUM-1805
import { congelarCliente } from '../../../invoicing/domain/clienteCongelado'; // SCRUM-729
import { congelarEmisorDesdeFicha } from '../../../invoicing/domain/emisorCongelado'; // SCRUM-665
// SCRUM-814 · el MISMO cerrojo de serie que toman `quotesAdmin` y `collect-rest`
// (`pg_advisory_xact_lock(SERIE_LOCK_NS, merchantId)`, SCRUM-234/728/358). Aquí pesa más que en
// ningún otro sitio: esta ruta la dispara el CLIENTE FINAL desde WhatsApp, y pulsar dos veces con
// mala cobertura es el caso NORMAL, no el raro.
import { tomarCerrojoDeSerie } from '../../../jobs/domain/albaranIdempotencia';
import { stageLinesReconciled, grossOfLines, lineasParaFacturar, tieneDescuentoGlobalConVariosIva } from '../../../invoicing/domain/invoiceLines.service'; // SCRUM-141: el total se deriva de las líneas
import { ERROR_DESCUENTO_GLOBAL_VARIOS_IVA, COPY_CREAR_CON_DESCUENTO_GLOBAL_VARIOS_IVA } from '../../domain/descuentoGlobalConVariosIva'; // SCRUM-887
import { ensureJobForQuote } from '../../../jobs/domain/job.service';
// SCRUM-805 · el sello del PRESUPUESTO. Canónico PROPIO: el del albarán no sella `total`,
// `validUntil`, `paymentTerms` ni las cláusulas, que es justo lo que se discute.
import { buildFirmaEvidenciaPresupuesto, contenidoDePresupuesto } from '../../domain/presupuestoSello';
import { requestIp } from '../../../system/audit.service';

import { applyVeriFactu } from '../../../invoicing/domain/verifactu.service'; // SCRUM-206b
import { debeEstarEnLaCadena } from '../../../invoicing/domain/portonDocumento'; // SCRUM-206b
import { recordAudit, sobreFiscal, flagsFiscalesDe } from '../../../system/audit.service'; // SCRUM-206b
import { sellarTrasEmision } from '../../../invoicing/domain/selladoEstado'; // SCRUM-205
import { exigirLineasFacturables, esErrorSinLineas, COPY_PUBLICO_SIN_LINEAS } from '../../../invoicing/domain/lineasFacturables'; // SCRUM-246
import { exigirGastosSinFacturar, esErrorGastoYaFacturado, ERROR_GASTO_YA_FACTURADO, COPY_GUARDAR_GASTO_YA_FACTURADO } from '../../../expenses/domain/gastosYaFacturados'; // SCRUM-2018
import { exigirTiposDeIvaEmitibles } from '../../../../core/validation/tiposIvaEmitibles'; // SCRUM-771
// SCRUM-602 (DOC-12) · normalizadores del dominio: el modo no se adivina y el texto vacío se queda vacío.
import { normalizarDireccionObra, normalizarModoDireccionObra } from '../../../../core/documentos/direccionObra';
// SCRUM-734 · el ÚNICO sitio donde se decide qué lleva el PDF del presupuesto.
import { paramsDePresupuestoParaPdf } from '../../domain/presupuestoParaPdf';
import { fotosParaElPdf } from '../../domain/fotosEnElPdf'; // SCRUM-1999
import { firmaTieneTrazo, ERROR_FIRMA_VACIA, COPY_FIRMA_VACIA } from '../../domain/firmaConTrazo';
import { ESTADOS_DECIDIBLES_POR_EL_CLIENTE, ERROR_PRESUPUESTO_YA_DECIDIDO, mensajeYaDecidido } from '../../domain/decisionDelCliente'; // SCRUM-1276
import { tieneVersionMasReciente, mensajeDeVersionMasReciente, ERROR_VERSION_NO_VIGENTE } from '../../domain/versionMasReciente'; // SCRUM-1302r


// SCRUM-728 · la sección crítica de la serie saturada: se traduce a un aviso legible en vez
// de un `internal_error`. NO sube el timeout ni toca el cerrojo.
import { esCerrojoSaturado, cuerpoCerrojoSaturado, ESTADO_CERROJO_SATURADO } from '../../../invoicing/domain/cerrojoSaturado';
import { bloquearTrabajoParaHijo, TrabajoDesaparecidoError } from '../../../jobs/domain/cerrojoDelTrabajo'; // SCRUM-2013
const router = Router();

// SCRUM-2013 · el «no existe» del trabajo de un adicional, dicho en UN sitio: lo contesta la comprobación previa y,
// si el trabajo se borra mientras se espera su cerrojo, el catch. Es la MISMA respuesta, no una segunda (su texto
// sigue pendiente del fundador: `tests/scrum275-message-en-superficie-publica.test.mjs`).
function trabajoDelAdicionalNoExiste(res: Response) {
  return res.status(404).json({ error: 'job_not_found' });
}

// SCRUM-95: rate limit por IP como defensa EN PROFUNDIDAD además del token opaco
// (Quote.decisionToken) — el token ya cierra el IDOR; esto acota además la velocidad
// de fuerza bruta/abuso masivo. P1-SEC-6 lo introdujo cuando accept/reject aún
// resolvían por id crudo. Desde SCRUM-1202 la única ruta de decisión es /decision.
const decisionLimiter = rateLimit({ scope: 'quote_decision', max: 20, windowMs: 60_000 });

/**
 * POST /quote/create
 * Crea un presupuesto en estado DRAFT.
 */
router.post('/create', async (req, res) => {
  try {
    const body = CreateQuoteSchema.parse(req.body);
    const { merchant_id, customer_id, currency } = body;

    // P1-SEC-5: este endpoint estaba montado SOLO con requireActivePlan, que NO
    // autentica (sin sesión hace next()) y confiaba en el merchant_id del BODY →
    // permitía crear presupuestos SIN login y en la cuenta de OTRO merchant (con
    // aviso WhatsApp e incremento de numeración ajenos). Ahora exige requireAuth
    // (req.merchantId) y se fuerza que el merchant del body sea el de la sesión.
    if (req.merchantId == null || merchant_id !== req.merchantId) {
      return res.status(403).json({ error: 'forbidden' });
    }

    // Validar: se necesita lines O tiers (no los dos, no ninguno)
    if (!body.lines && !body.tiers) {
      return res.status(400).json({ error: 'validation_error', details: 'lines or tiers required' });
    }

    // SCRUM-27: si viene un plan de cobro personalizado, debe cuadrar (≥1 tramo,
    // etiquetas no vacías, % > 0, y suman 100% exacto). Mensaje es-ES digno.
    if (body.customBillingPlan != null) {
      const planCheck = validateCustomBillingPlan(body.customBillingPlan);
      if (!planCheck.ok) {
        return res.status(400).json({ error: 'invalid_billing_plan', message: planCheck.error });
      }
    }

    const merchant = await prisma.merchant.findUnique({ where: { id: merchant_id } });
    if (!merchant) return res.status(404).json({ error: 'merchant_not_found' });

    // Cliente SIEMPRE dentro del merchant autenticado (no adjuntar el cliente de otro).
    const customer = await prisma.customer.findFirst({ where: { id: customer_id, merchantId: req.merchantId } });
    if (!customer) return res.status(404).json({ error: 'customer_not_found' });

    // Calcular total: si hay tiers, usamos el "better" (o el de en medio)
    let totalNum: number;
    let tiersWithTotal: (QuoteTier & { total: number })[] | undefined;
    let canonicalLines: any[];

    if (body.tiers) {
      tiersWithTotal = body.tiers.map((t) => ({ ...t, total: calcTierTotal(t.lines) }));
      const betterTier = tiersWithTotal.find((t) => t.id === 'better') ?? tiersWithTotal[1];
      totalNum = betterTier.total;
      canonicalLines = betterTier.lines; // líneas del tier recomendado como referencia
    } else {
      canonicalLines = body.lines!;
      // SCRUM-594 (DOC-04) · el descuento global entra en el MISMO sitio único que ya calculaba
      // el total. No hay una segunda aritmética: `calcTotal` es quien produce el `Quote.total`
      // que se guarda y que el PDF del presupuesto imprime tal cual (`pdf.service.ts:954`).
      totalNum = calcTotal(canonicalLines, body.discountGlobalAmount ?? null);
    }

    // SCRUM-887 · UN C NO SE GUARDA (comentario 15697). El editor ya lo impide; esto cierra la API.
    if (tieneDescuentoGlobalConVariosIva({ lines: canonicalLines, discountGlobalAmount: body.discountGlobalAmount ?? null })) {
      return res.status(400).json({
        error: ERROR_DESCUENTO_GLOBAL_VARIOS_IVA, message: COPY_CREAR_CON_DESCUENTO_GLOBAL_VARIOS_IVA,
      });
    }

    // Atribuir el técnico que crea la cotización (null = propietario)
    const creatorTeamMemberId = await getCreatorTeamMemberId(req);

    // ENT-2: si un técnico crea una cotización por encima del umbral, requiere aprobación
    const threshold = merchant.approvalThreshold != null ? Number(merchant.approvalThreshold) : null;
    const needsApproval =
      creatorTeamMemberId != null && threshold != null && totalNum > threshold;
    const initialStatus = needsApproval ? 'pending_approval' : 'draft';

    // ─────────────────────────────────────────────────────────────────────────
    // SCRUM-195 (rebanada 3) · EL PRESUPUESTO ADICIONAL SOBRE UN TRABAJO QUE YA EXISTE.
    //
    // Con `job_id`, el presupuesto nace ya enganchado al Trabajo (`Quote.jobId`), y por eso
    // aceptarlo NO crea un segundo Trabajo: `ensureJobForQuote` pregunta primero por
    // `Quote.jobId` desde la rebanada 1.
    //
    // SE COMPRUEBA LA TENENCIA ANTES DE ENGANCHAR (regla 2). Sin esto, un merchant podría
    // colgar un presupuesto —con su dinero— del Trabajo de OTRO con solo mandar un id: la
    // agregación de `totalCobrado` de la rebanada 1 lo sumaría al Trabajo ajeno.
    let jobIdDelAdicional: number | null = null;
    if (body.job_id != null) {
      const jobDestino = await prisma.job.findFirst({
        where: { id: body.job_id, merchantId: merchant_id },
        select: { id: true, status: true },
      });
      if (!jobDestino) return trabajoDelAdicionalNoExiste(res);
      // ⚠️ NO se comprueba el `status` del Trabajo, y es deliberado: colgar un adicional NO
      // reabre el Trabajo — un Trabajo terminado con un adicional pendiente se queda en
      // `terminado`, y su CTA sigue siendo «Cobrar», que es verdad porque queda dinero. Filtrar
      // por estado aquí sería inventar esa regla por la puerta de atrás. (SCRUM-2010 B2: desde el
      // 11-dic `terminado → en_curso` existe, pero solo como acción MANUAL, «Volver a en curso».)
      jobIdDelAdicional = jobDestino.id;
    }

    // 1) Crear el presupuesto (A1.2: número por merchant asignado en la misma
    // transacción, para que un fallo en el create no queme el contador)
    const quote = await prisma.$transaction(async (tx) => {
      // SCRUM-2013 · el adicional toma el cerrojo de SU trabajo antes de pedir número: contra un
      // DELETE /admin/jobs/:id simultáneo, o nace y el borrado lo ve (409), o el trabajo ya no está y no se
      // gasta número ni nace nada (el mismo 404 `job_not_found` de arriba).
      if (jobIdDelAdicional !== null) await bloquearTrabajoParaHijo(tx, jobIdDelAdicional, merchant_id);
      // SCRUM-2018 · un gasto YA FACTURADO no se guarda en un presupuesto (la segunda barrera; la primera es el panel,
      // SCRUM-2017). Antes de pedir número: si lanza, ni presupuesto ni número. Mira `lines` y las de cada opción.
      await exigirGastosSinFacturar(tx, merchant_id, body.lines, ...(body.tiers ?? []).map((t) => t.lines));
      // SCRUM-592 · la fila guarda la SECUENCIA; el texto `P260001` se deriva al pintarlo.
      const { seq: quoteNumber, year: seriesYear } = await allocateQuoteNumber(tx, merchant_id);
      return tx.quote.create({
        data: {
          merchantId: merchant_id,
          customerId: customer_id,
          quoteNumber,
          seriesYear, // SCRUM-1490: el año en que se numeró, guardado en la fila
          status: initialStatus,
          total: totalNum.toFixed(2),
          currency: currency.toUpperCase(),
          lines: canonicalLines,
          tiers: tiersWithTotal as any ?? undefined,
          paymentTerms: body.paymentTerms ?? null,
          customBillingPlan: body.customBillingPlan ?? undefined, // SCRUM-27: plan de tramos personalizado
          docFields: body.docFields ?? undefined, // A20.4: qué datos del cliente muestra el documento
          // SCRUM-594 (DOC-04) · el descuento global, en euros. `?? null` como los textos de
          // abajo: aquí «no lo mandó» y «lo quitó» acaban igual —columna vacía— y null lo dice.
          discountGlobalAmount: body.discountGlobalAmount ?? null,
          // SCRUM-593 (DOC-03): los dos textos libres del documento. `?? null` y no `?? undefined`
          // porque aquí null y «no lo mandó» acaban igual —columna vacía— y null lo dice mejor.
          docHeaderText: body.docHeaderText ?? null,
          docFooterText: body.docFooterText ?? null,
          // SCRUM-602 (DOC-12) · la dirección de la obra. `?? null` como los dos textos de arriba:
          // aquí «no lo mandó» y «lo quitó» acaban igual —columna vacía— y `null` lo dice.
          //
          // 🔴 EL TEXTO SE NORMALIZA Y EL MODO NO SE ADIVINA: un modo que no es ninguno de los tres
          // se guarda como `null` (= nadie decidió), nunca como el que más se le parece.
          shippingAddressMode: normalizarModoDireccionObra(body.shippingAddressMode),
          shippingAddress: normalizarDireccionObra(body.shippingAddress),
          // A16.2: caducidad — default 30 días, editable al crear
          validUntil: body.validUntil ?? new Date(Date.now() + 30 * 86_400_000),
          teamMemberId: creatorTeamMemberId,
          createdVia: body.created_via ?? 'text', // V0-3: telemetría quote_created_via
          payMethods: body.payMethods ?? undefined, // A2.1: selector al crear
          // SCRUM-195: el Trabajo al que pertenece. ⚠️ SCRUM-1190: «con valor = adicional» dejó de ser
          // cierto con SCRUM-1274, que manda `job_id` también en el PRIMER presupuesto de un Trabajo
          // (el hueco «Hacer presupuesto»). El rol vive en `esAdicional`, y hoy no lo escribe nadie.
          jobId: jobIdDelAdicional,
          // SCRUM-656 (T7 fase B) · LOS DOS CAMPOS QUE SE LEÍAN Y NO SE ESCRIBÍAN.
          //
          // 🔴 `ivaModo` ES UN DEFECTO DE LA FASE A, Y ERA MÍO: `quotesView.js:3294` lo manda, el
          // esquema lo acepta y `quotes.routes.ts:213` lo lee para el PDF — pero el `create` no lo
          // guardaba, así que el PDF recibía `null` SIEMPRE. El profesional elegía «IVA no
          // incluido» y el documento salía con el IVA sumado: un papel equivocado a un cliente,
          // sin que fallara nada.
          //
          // `clausulasExcluidas` es lo mismo en el otro sentido: sin esto, quitar una cláusula de
          // UN presupuesto no se podría guardar y la exclusión no existiría como producto.
          ivaModo: body.ivaModo ?? undefined,
          clausulasExcluidas: body.clausulasExcluidas ?? undefined,
        },
      });
    });

    // Avisar al admin/propietario por WhatsApp si requiere aprobación
    if (needsApproval) {
      const adminPhone = normalizePhone(merchant.whatsappPhone);
      if (adminPhone) {
        sendWhatsAppText({
          to: adminPhone,
          merchantId: quote.merchantId, // V0-2: demo solo a DEMO_SAFE_NUMBERS
          exentoDeLaPuerta: 'aviso-al-merchant', // SCRUM-1961: va al teléfono del merchant, no a un cliente
          text: `📋 Nuevo presupuesto ${displayQuoteNumber(quote, merchant)} por ${formatMoneyEs(totalNum, quote.currency) /* SCRUM-1288: «1.234,50 €», no «1234.50 EUR» */} pendiente de tu aprobación antes de enviarlo al cliente. Revísalo en tu panel de YaQu.`,
        }).catch(() => {});
      }
    }

    // 2) Generar PDF
    try {
      const pdf = await generateQuotePdf(paramsDePresupuestoParaPdf({
        // SCRUM-734 · el objeto ENTERO lo arma UN solo sitio. Aquí ya no se enumeran veinte
        // claves: se le pasa de dónde salen. Si mañana el documento estrena un campo, el
        // constructor deja de compilar hasta que alguien decida de dónde sale — que es antes de
        // que llegue, no después.
        quote, merchant, customer, fotos: await fotosParaElPdf(prisma, quote),
      }));

      await prisma.quote.update({
        where: { id: quote.id },
        data: { pdfUrl: pdf.publicUrlPath },
      });
    } catch (e) {
      console.error('Error generando PDF de presupuesto', e);
    }

    return res.status(201).json({
      id: quote.id,
      number: quote.quoteNumber, // A1.2: número visible (por merchant); el id queda para links/API
      numeroVisible: numeroVisibleDelPresupuesto(quote), // SCRUM-1444c: el número HECHO; `number` sigue mientras S2 migra
      status: quote.status,
      total: quote.total.toString(),
      currency: quote.currency,
    });
  } catch (err: any) {
    if (err?.name === 'ZodError') {
      return res.status(400).json({
        error: 'validation_error',
        // SCRUM-1199 · `issues`, no `errors`: en Zod 4 `err.errors` no existe y la clave no viajaba. Con tope: cada línea mala trae las suyas.
        details: err.issues.slice(0, 50),
      });
    }
    // SCRUM-2013 · el trabajo del adicional se borró mientras esperábamos su cerrojo.
    if (err instanceof TrabajoDesaparecidoError) return trabajoDelAdicionalNoExiste(res);
    // SCRUM-2018 · con un gasto ya facturado en sus líneas: el texto firmado y cuáles son.
    if (esErrorGastoYaFacturado(err)) {
      return res.status(409).json({ error: ERROR_GASTO_YA_FACTURADO, message: COPY_GUARDAR_GASTO_YA_FACTURADO, gastoIds: err.gastoIds });
    }
    console.error('POST /quote/create error', err);
    // SCRUM-728 · el cerrojo de serie no dio turno a tiempo. No es un fallo del servidor ni del
    // profesional: es cola. La transaccion se deshizo entera —ni documento, ni numero consumido—,
    // asi que repetir la misma accion unos segundos despues sale bien.
    if (esCerrojoSaturado(err)) return res.status(ESTADO_CERROJO_SATURADO).json(cuerpoCerrojoSaturado());
    return res.status(500).json({ error: 'internal_error' });
  }
});


// SCRUM-1202 · Aquí vivían POST /quote/:token/accept y /reject. Se RETIRARON: nadie las llamaba
// desde SCRUM-95, y /accept marcaba el presupuesto `accepted` SIN firma ni sello y reescribía
// `paymentTerms` y `evidence` con lo que trajera el cuerpo — cualquiera con el enlace del cliente
// aceptaba sin firmar y cambiaba las condiciones de cobro. La decisión del cliente entra SOLO
// por /decision, que exige el trazo.

// SCRUM-1276 · Parte L:398 («jamás reabrir»). El porqué, y por qué `draft` sigue decidible, en
// `decisionDelCliente.ts`.
const ESTADOS_DECIDIBLES = ESTADOS_DECIDIBLES_POR_EL_CLIENTE;

/**
 * La carrera perdida (P2025: la fila ya no está en un estado decidible). Se relee y se contesta
 * como si la petición hubiera llegado después: el mismo sentido es idempotente, el contrario no.
 */
async function respuestaTrasDecisionAjena(quote: { id: number; merchant?: any }, decision: string) {
  const ahora = await prisma.quote.findUnique({ where: { id: quote.id }, select: { status: true } });
  if (decision === 'accept' && ahora?.status === 'accepted') return { code: 200, body: { ok: true, status: 'already_accepted' } };
  if (decision === 'reject' && ahora?.status === 'rejected') return { code: 200, body: { ok: true, status: 'already_rejected' } };
  return { code: 409, body: { error: ERROR_PRESUPUESTO_YA_DECIDIDO, message: mensajeDeYaDecidido(ahora?.status ?? '', quote) } };
}

/** El texto N3 de ese estado (ver `mensajeYaDecidido`): el mismo que pinta la landing. */
function mensajeDeYaDecidido(status: string, quote: { merchant?: any }) {
  return mensajeYaDecidido(status, {
    quoteVerb: getLocale(quote.merchant?.country).quoteVerb,
    nombreDelNegocio: quote.merchant?.legalName || quote.merchant?.name || 'el profesional',
  });
}
const esFilaQueNoCasa = (e: any) => e?.code === 'P2025';

/**
 * POST /quote/:token/decision
 * Endpoint pensado para WhatsApp / n8n.
 *
 * Body:
 *  {
 *    "decision": "accept" | "reject",
 *    "comment": "texto opcional que escribe el cliente",
 *    "reason":  "opcional, motivo corto (ej. 'too_expensive')"
 *  }
 *
 * Efectos:
 *  - Actualiza el presupuesto con status, fechas y canal = 'whatsapp'
 *  - Si decision = accept → marca ACCEPTED y genera la siguiente factura
 *    según paymentTerms (FULL_UPFRONT o FIFTY_FIFTY).
 *
 * SCRUM-95 (🔴 la sexta puerta, la peor): esta ruta era pública, SIN auth y SIN
 * rate-limit, resolvía por Quote.id autoincremental (enumerable) y MUTABA estado
 * (aceptar/rechazar presupuestos ajenos) además de devolver NIF/dirección/teléfono
 * del profesional en el JSON. Ahora: token opaco y decisionLimiter.
 */
router.post('/:token/decision', decisionLimiter, async (req, res) => {
  try {
    // SCRUM-95: token opaco (Quote.decisionToken), NUNCA el id autoincremental. Token ausente/
    // malformado y token válido pero inexistente responden IGUAL (404 quote_not_found).
    const token = parseToken(req.params.token);

    const decision = String(req.body?.decision || '').toLowerCase();
    const comment = req.body?.comment ? String(req.body.comment) : undefined;
    const reason = req.body?.reason ? String(req.body.reason) : undefined;
    const signatureData = req.body?.signatureData ? String(req.body.signatureData) : null;
    const tierId = req.body?.tierId ? String(req.body.tierId) : null;

    if (!['accept', 'reject'].includes(decision)) {
      return res.status(400).json({ error: 'invalid_decision' });
    }

    // Cargamos el presupuesto con merchant, customer e invoices existentes
    const quote = token ? await prisma.quote.findUnique({
      where: { decisionToken: token },
      include: {
        merchant: true,
        customer: true,
        Invoice: true,
      },
    }) : null;

    if (!quote) {
      return res.status(404).json({ error: 'quote_not_found' });
    }

    // Si ya está aceptado/rechazado, devolvemos idempotente
    if (decision === 'accept' && quote.status === 'accepted') {
      return res.json({ ok: true, status: 'already_accepted' });
    }
    if (decision === 'reject' && quote.status === 'rejected') {
      return res.json({ ok: true, status: 'already_rejected' });
    }
    // SCRUM-1302r · una versión con otra más reciente en su grupo no se decide, en ningún sentido:
    // es la misma pregunta que hace la página del enlace (`versionMasReciente.ts`), para que el
    // `POST` fabricado con el enlace viejo no acepte lo que la página ya no deja aceptar. Va ANTES
    // del caducado (punto 5 de c.19454: «pide uno actualizado» sería falso habiendo ya uno). Una
    // versión aceptada o rechazada no llega aquí con el mismo sentido (idempotente, arriba) y la
    // pregunta la deja fuera (punto 6). Si la consulta falla, lanza → 500, nunca acepta a ciegas.
    if (await tieneVersionMasReciente(quote, quote.merchant)) {
      return res.status(409).json({
        error: ERROR_VERSION_NO_VIGENTE,
        message: mensajeDeVersionMasReciente(getLocale(quote.merchant?.country).quoteHasNewer, quote.merchant),
      });
    }

    // A16.2: un presupuesto caducado no se decide (la landing ya muestra el
    // copy oficial N3; esto cubre carreras entre pasadas del cron)
    if (isQuoteExpired(quote)) {
      return res.status(410).json({
        error: 'quote_expired',
        message: 'Este presupuesto caducó. Pide uno actualizado al profesional.',
      });
    }

    // SCRUM-892 · una firma que LLEGA tiene que tener trazo, en cualquier modo (un precio o «3
    // opciones»): antes se aceptaba `data:,` y se sellaba la evidencia sobre nada. Mandar la firma
    // es opcional —«Acepto sin firmar» manda `null` y sigue valiendo—; mandarla vacía, no.
    if (decision === 'accept' && req.body?.signatureData != null && !firmaTieneTrazo(req.body.signatureData)) {
      return res.status(422).json({ error: ERROR_FIRMA_VACIA, message: COPY_FIRMA_VACIA });
    }

    // SCRUM-1276 · primera barrera: el sentido CONTRARIO sobre un presupuesto ya decidido no pasa.
    // (El mismo sentido ya ha salido arriba con su 200 idempotente.)
    if (!ESTADOS_DECIDIBLES.includes(quote.status)) {
      return res.status(409).json({ error: ERROR_PRESUPUESTO_YA_DECIDIDO, message: mensajeDeYaDecidido(quote.status, quote) });
    }

    let updatedQuote: any = quote;
    let createdInvoice: any = null;
    // SCRUM-234 · si la EMISIÓN falla, la aceptación NO se pierde: ya está commiteada más
    // arriba, en otra transacción. Lo único que falta es el documento.
    let facturaPendiente = false;

    if (decision === 'accept') {
      // 1) Marcamos el presupuesto como ACCEPTED vía WhatsApp
      const now = new Date();

      // Si hay tiers y el cliente eligió uno, recalcular el total
      let tierTotal: string | undefined;
      let selectedLines: any[] | undefined;
      if (tierId && quote.tiers) {
        const tiers = quote.tiers as QuoteTier[];
        const chosen = tiers.find((t) => t.id === tierId);
        if (chosen) {
          tierTotal = calcTierTotal(chosen.lines).toFixed(2);
          selectedLines = chosen.lines;
        }
      }

      // ── SCRUM-805 · QUÉ FIRMÓ EL CLIENTE ──────────────────────────────────────────────────
      //
      // 🔴 SE SELLA EL CONTENIDO **FINAL**, y el orden de estas líneas es la mitad del ticket.
      // Esta misma ruta reescribe `total` y `lines` cuando el cliente elige un tramo (justo
      // debajo), así que sellar la fila de ANTES certificaría el presupuesto que el cliente NO
      // eligió. Es el mismo defecto que SCRUM-734 encontró en el PDF de esta ruta, un paso más
      // abajo: allí el papel enseñaba el total viejo; aquí el sello lo certificaría.
      //
      // Va en el MISMO `update` que la firma: lo que se sella y lo que se guarda salen del mismo
      // objeto y de la misma escritura. Dos escrituras dejarían una ventana en la que el
      // documento está firmado y sin sellar (SCRUM-438).
      //
      // Sólo se sella SI HAY TRAZO. Una aceptación sin firma no es una firma, y `evidenciaFirma`
      // es nullable justamente para eso: `null` significa «no se firmó» o «se firmó antes de que
      // esto existiera», y ninguna de las dos es «firma inválida».
      const evidenciaFirma = signatureData
        ? buildFirmaEvidenciaPresupuesto({
          contenido: contenidoDePresupuesto({
            ...quote,
            total: tierTotal ?? quote.total,
            lines: selectedLines ?? quote.lines,
          }),
          contenidoCongelado: {
            cliente: quote.customer?.legalName || quote.customer?.name || null,
            emisor: quote.merchant?.legalName || quote.merchant?.name || null,
            emisorNif: quote.merchant?.taxId || null,
          },
          canal: 'remoto',
          ip: requestIp(req),
          ua: (req.headers['user-agent'] as string) || null,
          tokenId: quote.decisionToken,
          // ⛔ EL RELOJ DEL SERVIDOR (`now`), nunca el del cliente. Una marca de tiempo que pone
          // quien firma no es una marca de tiempo: es una afirmación suya.
          firmadoAt: now,
        })
        : null;

      // SCRUM-1276 · segunda barrera: la condición de estado VA EN LA ESCRITURA. Si otra petición
      // decidió entre la lectura y aquí, Prisma no encuentra la fila (P2025) y esta no hace nada más:
      // ni historial, ni PDF, ni Trabajo, ni aviso al profesional.
      try {
      updatedQuote = await prisma.quote.update({
        where: { id: quote.id, status: { in: ESTADOS_DECIDIBLES } },
        data: {
          status: 'accepted',
          acceptedAt: now,
          decisionChannel: 'whatsapp',
          decisionComment: comment,
          rejectionReason: null,
          rejectedAt: null,
          // SCRUM-1273 · aceptado y archivado sería un compromiso que no sale en la lista (c.19605).
          archivedAt: null,
          ...(signatureData ? { signatureUrl: signatureData } : {}),
          ...(evidenciaFirma ? { evidenciaFirma: evidenciaFirma as any } : {}),
          ...(tierId ? { selectedTierId: tierId } : {}),
          ...(tierTotal ? { total: tierTotal } : {}),
          ...(selectedLines ? { lines: selectedLines } : {}),
        },
      });
      } catch (e) {
        if (!esFilaQueNoCasa(e)) throw e;
        const r = await respuestaTrasDecisionAjena(quote, decision);
        return res.status(r.code).json(r.body);
      }

      // ENT-3: historial
      recordCustomerEvent({
        merchantId: quote.merchantId,
        customerId: quote.customerId,
        type: 'quote_accepted',
        title: `Presupuesto ${displayQuoteNumber(quote, quote.merchant)} aceptado por el cliente`,
        detail: signatureData ? 'Firmado digitalmente' : null,
      });

      // Regenerar PDF con firma si se adjuntó
      if (signatureData) {
        try {
          const merchant = quote.merchant;
          const customer = quote.customer;
          const pdf = await generateQuotePdf(paramsDePresupuestoParaPdf({
            // 🔴 SCRUM-734 · `updatedQuote`, NO `quote`. Medido: esta ruta acaba de escribir
            // `total` y `lines` cuando el cliente elige un tramo, y el PDF se regeneraba desde
            // la fila ANTERIOR — el cliente firmaba la opción «Better» y el papel que quedaba
            // guardado enseñaba el total viejo. La firma tampoco hace falta pasarla aparte: el
            // `update` de arriba ya dejó `signatureUrl` y `acceptedAt` en la fila.
            quote: updatedQuote, merchant, customer, fotos: await fotosParaElPdf(prisma, updatedQuote),
          }));
          await prisma.quote.update({ where: { id: quote.id }, data: { pdfUrl: pdf.publicUrlPath } });
        } catch (e) {
          console.error('[decision] Error regenerando PDF con firma:', e);
        }
      }

      // A13.1 (JOB-1): auto-creación del Trabajo al aceptar (idempotente, nunca rompe)
      ensureJobForQuote(quote.id).catch(() => {});

      // 2) Según paymentTerms, generamos la siguiente factura
      const existingInvoices = quote.Invoice || [];

      // SCRUM-27: plan efectivo del Quote (custom si lo tiene, si no el preset); selección por
      // conteo igual que antes (misma semántica que getNextBillingStage).
      // SCRUM-2195 · la misma regla que las demás puertas: solo ocupan tramo las que siguen valiendo.
      const rectificadas = await rectificadasEntre(quote.merchantId, existingInvoices);
      // SCRUM-1986n · lo que toca facturar con los plazos que tenga `q`: se pregunta aquí y otra vez al emitir.
      const tramoQueToca = (q: any) => {
        const plan = resolveBillingPlan(q);
        return { plan, stage: plan[tramosDelPlan(q, existingInvoices, rectificadas).siguiente ?? plan.length] ?? null };
      };
      const { plan, stage } = tramoQueToca(updatedQuote);

      // SCRUM-1027 · regla 24 (enmienda SCRUM-612c): con el interruptor en OFF, en España, no se
      // emite NINGÚN documento ni se cobra por YaQu. La aceptación de arriba YA está commiteada y
      // sigue siendo válida (regla 24: "presupuestos, firma, albaranes y partes siguen igual") —
      // lo único que no ocurre es esto: no se intenta emitir, y por tanto no se marca
      // `facturaPendiente` (el aviso «tu factura está en proceso» sería FALSO para un merchant que
      // no va a emitir nunca: no hay factura pendiente, hay facturación apagada). Sin gate aquí,
      // `allocateInvoiceNumber` seguiría rechazando el modo `receipt` (punto único, SCRUM-1027),
      // pero DESPUÉS de abrir la transacción, y el catch de abajo lo convertiría en ese mismo
      // aviso falso. Ningún texto nuevo: se sigue, exactamente, el patrón ya decidido para el
      // botón de cobro (regla 24 / SCRUM-612 §6 M-6 — "ningún texto: los botones no se pintan").
      if (stage && getEmissionMode(quote.merchant) !== 'receipt') {
        // Copiar las líneas a la factura (la parte del tramo, ej. 50% en FIFTY_FIFTY).
        // Sin esto el PDF salía sin desglose y la huella VeriFactu con cuota IVA 0,00 (bug E2E V0-1).
        // updatedQuote (no quote): si el cliente eligió un tier, total y líneas ya son los del tier.
        // SCRUM-141: el importe se DERIVA de las líneas del tramo — el total de una factura es
        // consecuencia de sus líneas. Antes salía de `distributeStageAmounts` con las líneas
        // escaladas aparte, y el desfase de redondeo quedaba sellado en la huella VeriFactu.
        const quoteLines = lineasParaFacturar(updatedQuote); // SCRUM-887: el dto de línea, aplicado
        const lineasDelTramo = (suPlan: BillingStage[], tramo: BillingStage) => stageLinesReconciled(
          quoteLines, suPlan, tramo.index, distributeStageAmounts(updatedQuote.total, suPlan)[tramo.index],
        );
        let scaledLines = lineasDelTramo(plan, stage);

        // SCRUM-246 · ANTES de pedir número. Si no hay nada que cobrar, no se emite y la serie
        // ni se entera: comprobarlo DESPUÉS obligaría a modificar una factura ya numerada o a
        // deshacerla, y deshacer es lo que crea el hueco que hay que justificar ante Hacienda.
        //
        // ⚠️ Aquí quien dispara es el CLIENTE FINAL, y él no puede arreglar un presupuesto sin
        // conceptos. Su aceptación ya está commiteada más arriba y sigue siendo válida: lo único
        // que no ocurre es la emisión. El copy lo dice sin pedirle que repita nada.
        exigirLineasFacturables(scaledLines);
        // SCRUM-771 · y que el tipo de IVA EXISTA. Mismo sitio y misma razón que la línea de
        // arriba: ANTES de pedir número, nunca después. Deriva de `invalidTipoIva`; aquí no
        // hay segunda lista de tipos. El emisor no lo comprueba, y no se toca (regla 38).
        exigirTiposDeIvaEmitibles(scaledLines);

        // ── EL ORDEN DE ESTAS DOS COSAS ES TODA LA RESOLUCIÓN DEL CONFLICTO 246 ↔ 234 ──────
        //
        // 246 impide LLEGAR a emitir; 234 protege la emisión cuando sí procede. No compiten: se
        // encadenan, y por eso el portón va FUERA del `try` de abajo.
        //
        // Si cayera DENTRO, su `FacturaSinLineasError` lo tragaría el catch de 234: el cliente
        // vería el aviso de «tu factura está en proceso» y un 200, cuando la verdad es que no hay
        // nada que emitir. Fuera, el throw sube al catch de la ruta (`esErrorSinLineas`), que
        // responde 409 con `COPY_PUBLICO_SIN_LINEAS`.
        //
        // Cada caso conserva LITERALMENTE el texto que ya traía (regla 30): sin líneas → el de
        // 246; emisión fallida → el `avisoFactura` de 234. No se ha redactado ninguna frase nueva.

        // ── SCRUM-234 · la emisión con su propio catch, y esto es superficie PÚBLICA ────────
        //
        // Antes, cualquier fallo aquí caía en el catch general de la ruta y el CLIENTE FINAL
        // recibía `500 { error: 'internal_error' }`, que `apiRequest` le muestra como
        // «API 500: internal_error». En el momento de aceptar un presupuesto, eso es lo peor
        // que le puede pasar: parece que su aceptación no ha valido, y sí ha valido.
        //
        // La aceptación se commitea ANTES (otra transacción, más arriba), así que separar los
        // dos fallos no es cosmética: son dos hechos distintos y el cliente merece saber cuál
        // ocurrió. Aquí no se entrega ningún documento —`createdInvoice` se queda en null— así
        // que no hay fail-open: hay un aviso donde antes había un error técnico.
        let invoice: any = null;
        // SCRUM-729 · antes de abrir la transacción: dentro está el cerrojo de serie desde la
        // primera línea (SCRUM-814) y todo lo de dentro se serializa entre emisiones.
        const clienteCongelado = await congelarCliente(prisma, quote.merchantId, quote.customerId);
        // SCRUM-665 · idem para el emisor. `quote.merchant` ya viene completo por el `include` de
        // arriba (línea ~503): sin viaje nuevo. Mismo criterio que el resto de esta ruta con
        // `quote.merchant` (líneas 669, 803): no se gatea aparte — un `quoteId` con merchant
        // huérfano ya rompería antes, en `getEmissionMode(quote.merchant)`.
        const emisorCongelado = congelarEmisorDesdeFicha(quote.merchant!);
        try {
        invoice = await prisma.$transaction(async (tx) => {
          // ── SCRUM-814 · EL CERROJO PRIMERO, Y EL RECUENTO DENTRO ───────────────────────────
          //
          // `stage` se eligió ARRIBA con el recuento de `quote.Invoice`, fuera de la transacción.
          // Envolver la creación no protege una decisión tomada antes de abrirla, y aquí el
          // disparador es el CLIENTE FINAL: dos toques con mala cobertura emitían dos facturas
          // del MISMO tramo. Mismo cerrojo y mismo orden que los otros dos caminos.
          await tomarCerrojoDeSerie(tx, quote.merchantId);
          const emitidasAhora = await tx.invoice.count({
            where: { quoteId: quote.id, merchantId: quote.merchantId }, // regla 2: scoped
          });

          // 🔴 AQUÍ NO SE RECALCULA EL TRAMO, y es la diferencia con los otros dos caminos.
          //
          // En `quotesAdmin` y en «cobrar el resto» quien pierde la carrera emite el tramo
          // SIGUIENTE, porque quien pulsó pedía «emite lo que toque». Aquí no: lo que el cliente
          // hizo fue ACEPTAR, una sola vez, aunque el dedo tocara dos. Recalcular emitiría el
          // «Final» de golpe junto al «Anticipo» —los dos tramos de una tacada por un doble
          // toque—, que es cobrar antes de tiempo. Se sale sin escribir nada: su factura ya
          // existe, la emitió su gemela.
          if (emitidasAhora !== existingInvoices.length) return null;

          // SCRUM-1986n · se factura con los plazos de ESTE momento. Se leen con el cerrojo de serie ya tomado,
          // que es el que toma quien los guarda, y antes de pedir número. Solo se lee: la fila no se bloquea.
          // Todo lo que sale después (factura, cobro, aviso y respuesta) usa estos.
          const plazos = await tx.quote.findFirst({
            where: { id: quote.id, merchantId: quote.merchantId }, // regla 2: scoped
            select: { paymentTerms: true, customBillingPlan: true },
          });
          updatedQuote = { ...updatedQuote, ...plazos };
          const vigente = tramoQueToca(updatedQuote);
          if (!vigente.stage) return null; // ya no hay plazos que facturar al aceptar: no es una emisión fallida
          scaledLines = lineasDelTramo(vigente.plan, vigente.stage);
          exigirLineasFacturables(scaledLines);
          const invoiceAmount = grossOfLines(scaledLines);
          const isCustomPlan = Array.isArray(updatedQuote.customBillingPlan) && updatedQuote.customBillingPlan.length > 0;

          const invoiceNumber = await allocateInvoiceNumber(tx, quote.merchantId, {
            camino: 'C1',
            // Quien emite aquí NO es el pro: es el cliente final pulsando en WhatsApp.
            // `ref` nombra la VÍA, nunca el token (sería guardar una credencial).
            actor: { tipo: 'cliente_final', ref: 'quote_token' },
          });
          return crearFacturaEmitida(tx, clienteCongelado, emisorCongelado, {
            merchantId: quote.merchantId,
            customerId: quote.customerId,
            quoteId: quote.id,
            number: invoiceNumber,
            type: 'F1',
            total: invoiceAmount.toFixed(2),
            stageLabel: isCustomPlan ? vigente.stage.label : null, // SCRUM-27: etiqueta congelada (solo custom)
            docFooterText: quote.docFooterText ?? null, // SCRUM-1787l (c.22345 ②⑤): las Observaciones; la cabecera NO
            payMethods: formasDePagoACongelar({ presupuesto: quote, merchant: quote.merchant, importe: Number(invoiceAmount), moneda: quote.currency.toUpperCase() }) ?? undefined, // SCRUM-1805 (c.22404, c.22429)
            currency: quote.currency,
            lines: scaledLines.length > 0 ? scaledLines : undefined,
            pdfUrl: 'PENDING_PDF',
            qrData: 'PENDING_QR',
            registerId: null,
          });
        });

        // ── SCRUM-206b · SELLAR AL EMITIR. Este camino NO sellaba en absoluto.
        //
        // Medido: de los 7 sitios que crean factura, este y el de `jobs.routes.ts` eran los ÚNICOS
        // sin sellado. Y no los cubría nada: la creencia razonable era que el sellado perezoso de
        // `ensureInvoicePdf` los recogía al pedir el PDF, pero lo que sigue a la emisión aquí es
        // `sendInvoicePaymentRequest`, y ese servicio NO toca el PDF ni el sellado (solo importa
        // `ensureChargeReceiptToken`). Así que la factura quedaba emitida, numerada y FUERA de la
        // cadena hasta que alguien, algún día, abriese su PDF. Si nadie lo abría, nunca entraba.
        //
        // Se sella DESPUÉS del commit y con el cliente global: `applyVeriFactu` lanza si recibe uno
        // de transacción, porque sellar dentro de la tx de emisión bifurca la cadena (SCRUM-173/177).
        //
        // ⚠️ POR QUÉ AQUÍ «registrar y seguir» SÍ es correcto, y en `lib/invoicing.ts` no lo era:
        // allí la continuación ENTREGABA un documento sin huella. Aquí no sale ningún byte — la
        // factura queda existiendo y sin sellar, y el portón de SCRUM-206 garantiza que no produzca
        // documento hasta que se selle. El número NO se revierte (regla 29): revertir es lo que
        // crearía el hueco en la serie que habría que justificar ante Hacienda.
                  // No sale ningún documento de aquí: lo impide el portón de SCRUM-206.
    // ⚠️ El sellado pasa a `sellarTrasEmision` (SCRUM-205, punto unico). El arreglo de
    // SCRUM-206b no se pierde: este camino SIGUE sellando, solo que por la puerta comun,
    // que ademas registra el fallo por dentro. La llamada suelta a applyVeriFactu se va.
        // SCRUM-205 · punto único de sellado, después del commit.
        //
        // C1 lo dispara el CLIENTE FINAL, y eso es legítimo: el hecho que emite es que ACEPTE
        // el presupuesto, no que abra un PDF. Lo que el ticket corrige es lo segundo.
        // Este camino tampoco sellaba: dependía del sellado perezoso de `ensureInvoicePdf`.
        // SCRUM-814 · si la carrera la ganó la gemela no hay factura que sellar, y llamar aquí
        // con `null` reventaría: caería en el `catch` de abajo y marcaría `facturaPendiente` por
        // una factura que SÍ existe — sellada ya por la petición que la creó.
        if (invoice) await sellarTrasEmision(invoice, quote.merchant, prisma);

        } catch (e: any) {
          // SCRUM-1986n · sin nada que facturar, el 409 de siempre: lo mismo que el portón de arriba.
          if (esErrorSinLineas(e)) throw e;
          // El caso conocido es la colisión de serie (P2002 sobre `invoices.number`), que
          // SCRUM-234 elimina de raíz con el cerrojo. El catch se queda igualmente: cubre
          // cualquier fallo de emisión, y lo que NO puede volver a pasar es que el cliente
          // se lleve un error técnico por algo que su aceptación ya resolvió.
          console.error('[quote_decision_C1] emisión fallida tras aceptar:', e?.code || '', e?.message || e);
          facturaPendiente = true;
        }

        // SCRUM-814 · `null` = la carrera la ganó la gemela. NO se marca `facturaPendiente`: eso
        // le diría al cliente «tu factura está en proceso; si no la recibes hoy, coméntaselo al
        // profesional» por una factura que SÍ existe — una llamada de soporte por algo que no ha
        // pasado. Y al dejar `createdInvoice` vacío tampoco se manda el segundo `payment_request`
        // por WhatsApp: el mismo aviso dos veces al mismo cliente (regla 28).
        if (invoice === null) {
          console.log(tramoQueToca(updatedQuote).stage
            ? '[quote_decision_C1] el tramo lo emitió una petición simultánea; no se repite'
            : '[quote_decision_C1] el presupuesto ya no tiene plazos que facturar al aceptar');
        }
        createdInvoice = invoice;


        

        


        // 3) Si las condiciones de pago son FULL_UPFRONT, enviamos la factura por
        // WhatsApp (payment_request_es). Llamada DIRECTA al servicio de dominio:
        // antes se hacía fetch a /admin/... que fallaba por falta de sesión.
        // Si no hay condiciones de pago grabadas, FULL_UPFRONT como default.
        if ((updatedQuote.paymentTerms || 'FULL_UPFRONT') === 'FULL_UPFRONT' && createdInvoice) {
          sendInvoicePaymentRequest(createdInvoice.id).catch((err) => {
            console.error('[POST /quote/:id/decision] error enviando payment_request:', err);
          });
        }
      }

    } else {
      // decision === 'reject'
      // SCRUM-1276 · la misma segunda barrera: nunca se rechaza por detrás de una aceptación.
      try {
      updatedQuote = await prisma.quote.update({
        where: { id: quote.id, status: { in: ESTADOS_DECIDIBLES } },
        data: {
          status: 'rejected',
          rejectedAt: new Date(),
          acceptedAt: null,
          decisionChannel: 'whatsapp',
          rejectionReason: reason || comment || null,
          decisionComment: comment ?? null,
          // SCRUM-1273 · la decisión del cliente lo devuelve a la lista (c.19605, decisión 1).
          archivedAt: null,
        },
      });
      } catch (e) {
        if (!esFilaQueNoCasa(e)) throw e;
        const r = await respuestaTrasDecisionAjena(quote, decision);
        return res.status(r.code).json(r.body);
      }

      // ENT-3: historial
      recordCustomerEvent({
        merchantId: quote.merchantId,
        customerId: quote.customerId,
        type: 'quote_rejected',
        title: `Presupuesto ${displayQuoteNumber(quote, quote.merchant)} rechazado por el cliente`,
        detail: reason || comment || null,
      });
    }

    // Notificar al profesional por WhatsApp (J1: texto libre si la ventana 24 h está abierta;
    // si está cerrada, fallback a la plantilla merchant_alert_es). Fire-and-forget.
    {
      const customerName = quote.customer?.name || 'El cliente';
      // SCRUM-1277 · `updatedQuote`, NO `quote`: si el cliente eligió un tramo, el `update` de
      // arriba reescribió el total y `quote` es la fila de ANTES (121 donde aceptó 363). Mismo
      // origen que el Trabajo. Y en es-ES con el formateador de la casa («363,00 €», no «363.00 EUR»).
      const amount = formatMoneyEs(updatedQuote.total, updatedQuote.currency);
      const qNum = displayQuoteNumber(quote, quote.merchant); // A1.2: número por merchant, no el id global
      const freeText = decision === 'accept'
        ? `✅ ${customerName} aceptó tu presupuesto ${qNum} por ${amount}`
        : `❌ ${customerName} rechazó el presupuesto ${qNum}. Motivo: ${reason || comment || 'Sin especificar'}`;
      notifyMerchantAlert({
        merchantId: quote.merchantId,
        merchantPhone: quote.merchant?.whatsappPhone,
        customerName,
        action: decision === 'accept' ? 'ha aceptado tu presupuesto' : 'ha rechazado tu presupuesto',
        detail: decision === 'accept' ? `${amount} · Presupuesto ${qNum}` : `Presupuesto ${qNum}`,
        freeText,
      }).catch((err) => console.error('[decision] Error notificando al merchant:', err));
    }

    // Nota: usamos `quote` (el original con include) para merchant / customer
    const merchant = quote.merchant;
    const customer = quote.customer;

    return res.json({
      ok: true,
      // SCRUM-234 · solo aparece si la emisión falló. Callarlo dejaría al cliente esperando un
      // documento que nadie le va a mandar: hoy NO hay reintento automático (pregunta abierta 1
      // del ticket), así que el aviso tiene que decir qué hacer, no prometer que llegará solo.
      //
      // [PENDIENTE microcopy oficial] — regla 30. Lo lee el CLIENTE FINAL, no el profesional:
      // ni «serie», ni «numeración», ni «VeriFactu», ni el código del error (regla 26).
      ...(facturaPendiente
        ? { facturaPendiente: true, avisoFactura: 'Hemos recibido tu aceptación. Tu factura está en proceso; si no la recibes hoy, coméntaselo al profesional.' }
        : {}),
      quote: {
        id: updatedQuote.id,
        status: updatedQuote.status,
        acceptedAt: updatedQuote.acceptedAt,
        rejectedAt: updatedQuote.rejectedAt,
        decisionChannel: updatedQuote.decisionChannel,
        decisionComment: updatedQuote.decisionComment,
        rejectionReason: updatedQuote.rejectionReason,
        paymentTerms: (updatedQuote as any).paymentTerms ?? null,
        total: updatedQuote.total,
        currency: updatedQuote.currency,
      },
      invoice: createdInvoice
        ? {
            id: createdInvoice.id,
            number: createdInvoice.number,
            total: createdInvoice.total,
            currency: createdInvoice.currency,
            pdfUrl: createdInvoice.pdfUrl,
            createdAt: createdInvoice.createdAt,
            status: createdInvoice.status,
          }
        : null,
      merchant: merchant
        ? {
            id: merchant.id,
            name: merchant.name || merchant.legalName || null,
            legalName: merchant.legalName,
            taxId: merchant.taxId,
            address: merchant.address,
            whatsappPhone: merchant.whatsappPhone,
            defaultCurrency: merchant.defaultCurrency,
          }
        : null,
      customer: customer
        ? {
            id: customer.id,
            name: customer.name,
            phone: customer.phone,
            email: customer.email,
          }
        : null,
    });

  } catch (err) {
    console.error('[POST /quote/:token/decision] error', err);
    // SCRUM-246 · aquí lo lee el CLIENTE FINAL, no el profesional, y él no puede arreglar un
    // presupuesto sin conceptos. Su aceptación YA está commiteada más arriba y sigue valiendo:
    // lo único que no ha ocurrido es la emisión. Por eso el copy no le pide que repita nada.
    if (esErrorSinLineas(err)) {
      return res.status(409).json({ ok: false, error: 'factura_sin_lineas', message: COPY_PUBLICO_SIN_LINEAS });
    }
    return res.status(500).json({ error: 'internal_error' });
  }
});



export default router;
