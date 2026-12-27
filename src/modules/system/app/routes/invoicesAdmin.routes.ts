// src/modules/system/app/routes/invoicesAdmin.routes.ts
import { direccionDeLaFactura, direccionEnUnaLinea } from '../../../invoicing/domain/direccionCongelada'; // SCRUM-1787d
import { Router, type Request } from 'express';
import type { Prisma } from '@prisma/client'; // SCRUM-2195
import { formatMoneyEs, formatImporteEs } from '../../../../core/utils/utils'; // SCRUM-931: la forma de la casa (A6.6)
// SCRUM-1397 · qué facturas ve quien pregunta: UNA puerta para la lista, la ficha y el PDF.
import { whereFacturasVisibles, puedeVerLaFactura, type QuienPide } from '../../../../core/documentos/accesoALaFactura';
// SCRUM-597 (DOC-07 · P-DOC-3): el coste congelado en la línea es economía del negocio.
// Quién lo ve se PREGUNTA a la política, no se decide aquí.
import { veEconomiaDelNegocio } from '../../../../core/visibilidadEconomica';
import { facturaDeListaSinDinero, facturaDeFichaSinDinero } from '../../../../core/documentos/facturaParaElRol'; // SCRUM-1762am
import {
  normalizarAsignados, escribirAsignadosDeDocumento, leerAsignadosDeDocumento,
  type ClienteDeAsignacionDeDocumento,
} from '../../../../core/documentos/asignacionDeDocumento'; // SCRUM-597 (DOC-07)

import { recordAudit, recordAuditOrThrow, requestIp, actorDeRequest, sobreFiscal, flagsFiscalesDe } from '../../audit.service'; // A11.1 (S2) · SCRUM-207
import { requireRole } from '../../../../core/http/authMiddleware'; // A21.3 (S1)
import { UnpayNotAllowedError, puedeCobrarPorPasarela } from '../../invoiceAdmin';
import { esPorElImporteEntero, originalesRectificadas, rectificadasSinCobrar } from '../../../billing/domain/rectificadaEntera'; // SCRUM-2190c
import { recalcJobCobradoForInvoice, recalcJobCobradoForInvoices } from '../../../jobs/domain/job.service'; // SCRUM-2190l
import { soltarLoFacturado } from '../../../jobs/domain/soltarLoFacturado'; // SCRUM-2195
import { tomarCerrojoDeSerie } from '../../../jobs/domain/albaranIdempotencia';
import { cerrarPagosDeStripe } from '../../../billing/domain/cerrarPagosDeStripe'; // SCRUM-2191c
import { esFilaQueNoCasa } from '../../../billing/domain/estadoDelCobro'; // SCRUM-1303
import {
  listInvoicesAdmin,
  getInvoiceDetailAdmin,
  updateInvoiceStatusAdmin,
  NO_SE_MARCAN_PAGADAS_EN_LOTE,
  setInvoiceTags,
  MetodoDeCobroObligatorioError, // SCRUM-1316l
  llevaLineaAlDiez, // SCRUM-1316l
  COPY_METODO_OBLIGATORIO_IVA_10, // SCRUM-1316l
  METODOS_CON_AVISO_IVA_10, // SCRUM-1316l
  cerrarCobroDeFacturaPagada, // SCRUM-1803
} from '../../invoiceAdmin';

import { BASE_URL } from '../../../../core/config/env';
import { prisma } from '../../../../core/db/prisma';
import { cabeEnColumnaInt } from '../../../../core/validation/enteroDeColumna'; // SCRUM-1379
import { applyVeriFactu, applyVeriFactuAnulacion } from '../../../invoicing/domain/verifactu.service'; // SCRUM-153
import { allocateInvoiceNumber, isReceiptNumber, appendStageLabel } from '../../../invoicing/domain/invoiceNumber.service';
import { isDemoMerchant, DEMO_WATERMARK, motivoSiiSinEmision } from '../../../invoicing/domain/emission.service';
import { getDeliveryStatus } from '../../../messaging/domain/whatsappLog.service';
import { envioDelDocumento, correoDelDocumentoSalio } from '../../../billing/domain/envioDelDocumento'; // SCRUM-885b · 1787o
// SCRUM-499 · la MISMA lectura del método que Cobros e Informes, y el rótulo del «no consta» que
// ya vive una sola vez (SCRUM-474, aprobado por el asesor el 10-ago-2026).
import { metodoDeUnCobro, ROTULO_SIN_METODO } from '../../../billing/domain/metodoDeCobro';
import { recordCustomerEvent } from '../../customerEvents.service';

import { sendWhatsAppTemplate, sendWhatsAppText, sendWhatsAppWindowFirst } from '../../../../integrations/whatsapp';
import { buildPaymentRequest } from '../../../../integrations/whatsappTemplates';
import { sendInvoicePaymentRequest } from '../../../billing/domain/invoiceWhatsApp.service';
import { canalDeWhatsApp } from '../../../../core/contacto/canalDeWhatsApp'; // SCRUM-590 (CONT-19)
import { nombreQueFirma } from '../../../../core/contacto/nombreQueFirma'; // SCRUM-2049
import fs from 'fs';
import { ensureInvoicePdf, ensureChargeReceiptToken } from '../../../../lib/invoicing';
// SCRUM-728 · la sección crítica de la serie saturada: se traduce a un aviso legible en vez
// de un `internal_error`. NO sube el timeout ni toca el cerrojo.
import { esCerrojoSaturado, cuerpoCerrojoSaturado, ESTADO_CERROJO_SATURADO } from '../../../invoicing/domain/cerrojoSaturado';
import { sendSuccessBody, SEND_FAILURE_MESSAGES, type SendFailureReason } from '../../../../lib/sendOutcome'; // SCRUM-126
import { esErrorSinSellar, ERROR_SIN_SELLAR, type MerchantPorton } from '../../../invoicing/domain/portonDocumento'; // SCRUM-206
import { sellarTrasEmision, sellarAnulacionTrasEmision, SELLADO_HECHO, SELLADO_PENDIENTE, puedeProducirDocumento, ERROR_PDF_SIN_SELLAR } from '../../../invoicing/domain/selladoEstado'; // SCRUM-205
import { resolverFechaDeCobro } from '../../../billing/domain/fechaDeCobro'; // SCRUM-397
import { zonaDelMerchant } from '../../../../core/zonaDelMerchant'; // SCRUM-1093 (bulk-paid)
import { apuntarCobroDeFactura } from '../../../billing/domain/cobrosDeFactura'; // SCRUM-1732 (bulk-paid)
import { exigirLineasFacturables, esErrorSinLineas, ERROR_SIN_LINEAS, COPY_ADMIN_SIN_LINEAS } from '../../../invoicing/domain/lineasFacturables'; // SCRUM-246
import { esErrorGastoYaFacturado, ERROR_GASTO_YA_FACTURADO } from '../../../expenses/domain/gastosYaFacturados'; // SCRUM-2018
import { exigirTiposDeIvaEmitibles } from '../../../../core/validation/tiposIvaEmitibles'; // SCRUM-771
import { exigirCausaLineaEmitible } from '../../../../core/validation/causaLineaEmitible'; // SCRUM-1051d
import { exigirDestinatarioParaIsp, esErrorDestinatarioIsp } from '../../../invoicing/domain/destinatarioIsp'; // SCRUM-1051g
import { emitInvoice } from '../../../invoicing/domain/invoicing.service'; // SCRUM-289 (C7)
import { crearFacturaEmitida } from '../../../invoicing/domain/crearFacturaEmitida'; // SCRUM-729
import {
  congelarDesdeFicha, congelarParaRectificativa, clienteDelDocumento,
} from '../../../invoicing/domain/clienteCongelado'; // SCRUM-729
import { congelarEmisorDesdeFicha } from '../../../invoicing/domain/emisorCongelado'; // SCRUM-665
import { puedeRectificarse } from '../../../invoicing/domain/rectificabilidad'; // SCRUM-308
import { calcVatBreakdown } from '../../../invoicing/domain/vat.service'; // SCRUM-289
import { numeroQueImprimeElPapel } from '../../../quotes/domain/revision'; // SCRUM-1444k
import {
  modoDocumentoSuelto, validarFacturaSuelta, vencimientoDeLaSuelta,
  ERROR_MODO_SIN_FACTURA, ERROR_CLIENTE_INVALIDO,
} from '../../../invoicing/domain/facturaSuelta'; // SCRUM-289 (A0.3)
import { falloDeEnvioDeFactura } from '../../../invoicing/domain/envioQueNoSale'; import { formasDePagoACongelar } from '../../../invoicing/domain/formasDePagoACongelar'; // SCRUM-1478 · SCRUM-1787s

const router = Router();

/**
 * SCRUM-2190d · el cuerpo del 409 de una factura que ya no se cobra: la pantalla pinta `message`; sin él enseñaba el código.
 * Lo dan el reenvío y, desde SCRUM-2190i, marcarla como cobrada. Literales firmados (c.24771), en un solo sitio.
 */
function yaNoSeCobra(reason: 'invoice_annulled' | 'invoice_rectified') {
  const message = reason === 'invoice_annulled'
    ? 'Esta factura está anulada: ya no hay nada que cobrar.'
    : 'Esta factura está rectificada por el importe entero: ya no hay nada que cobrar.';
  return { error: reason, message };
}

/** SCRUM-1397 · quién pregunta, tal como lo deja `requireAuth`, para la puerta de las facturas. */
const quienPide = (req: Request): QuienPide => ({
  merchantId: req.merchantId!, userRole: req.userRole, teamMemberId: req.teamMemberId,
});

/**
 * GET /admin/invoices?status=pending|paid|expired|all&search=texto
 */
router.get('/', async (req, res) => {
  try {
    // SCRUM-1762as · a quien no ve el dinero no se le filtra por cobro: «dame las pagadas» también lo diría.
    const status   = req.query.status && veEconomiaDelNegocio(req.userRole) ? String(req.query.status) : 'all';
    const search   = req.query.search   ? String(req.query.search)   : undefined;
    const dateFrom = req.query.dateFrom ? new Date(String(req.query.dateFrom)) : null;
    const dateTo   = req.query.dateTo   ? (() => { const d = new Date(String(req.query.dateTo)); d.setHours(23,59,59,999); return d; })() : null;

    // SCRUM-1397 · un Técnico lista SUS facturas (autor, Trabajo o asignada); el admin, todas.
    const recorte = await whereFacturasVisibles(quienPide(req));
    const invoices = await listInvoicesAdmin(req.merchantId, status, search, dateFrom, dateTo, recorte);
    // El listado devuelve la fila ENTERA de `invoices`: al operario, sólo lo de la lista cerrada (SCRUM-1762am).
    res.json(veEconomiaDelNegocio(req.userRole) ? invoices : invoices.map(facturaDeListaSinDinero));
  } catch (err) {
    console.error('[GET /admin/invoices]', err);
    res.status(500).json({ error: 'internal_error' });
  }
});

/**
 * POST /admin/invoices — SCRUM-289 (A0.3) · LA FACTURA SUELTA.
 *
 * Sin presupuesto, sin trabajo y sin albarán: `quoteId: null`. Es el octavo camino de creación y
 * el ÚNICO que no nace de un documento — los siete anteriores resuelven el `customerId` DEL
 * documento del que salen (medido en SCRUM-287), y por eso éste necesita que se lo digan.
 *
 * SOLO ALTA (regla 29). Esta ruta no edita ni borra, y no debe crecer hacia ahí: una factura
 * emitida se rectifica con R1 o se anula con registro, que ya tienen su sitio (`/:id/rectify`,
 * `/:id/annul`). El guard de SCRUM-289 vigila que este entrypoint no abra esa puerta.
 *
 * El gate es `modoDocumentoSuelto`, la MISMA función cuyo veredicto viaja al front en
 * `GET /admin/me` — no una segunda copia del criterio.
 */
router.post('/', requireRole('admin'), async (req, res) => {
  try {
    const merchant = await prisma.merchant.findUnique({
      where: { id: req.merchantId },
      // SCRUM-665 · se ensancha a los siete del emisor congelado (taxId también faltaba aquí).
      // Esta lectura alimenta `modoDocumentoSuelto` más abajo: es camino de emisión, y el
      // congelado sale a coste cero, porque el viaje ya se hacía.
      select: {
        id: true, email: true, country: true, flags: true, defaultCurrency: true,
        // SCRUM-1585: el modo mira el SII; obligatorio en `MerchantLike`.
        llevaLibrosPorSii: true,
        name: true, legalName: true, taxId: true, address: true, logoUrl: true, whatsappPhone: true, iban: true, clabe: true, bizumPhone: true, connectStatus: true, stripeAccountId: true, // SCRUM-1787s (c.22415): + los cinco que mira `formasDePagoActivas`
      },
    });
    if (!merchant) return res.status(404).json({ error: 'not_found' });

    // GATE. 409 NOMBRADO y no un 500: quien lo reciba tiene que poder distinguir «aquí no toca»
    // de «se ha roto algo».
    //
    // SCRUM-346 (A0.5): el veredicto tiene TRES valores. `justificante` ya NO cae aquí — el
    // profesional español real sí puede crear su documento suelto, solo que es un justificante.
    // Aquí solo queda `'no'`, que es el fallo cerrado (sin merchant).
    const modoSuelto = modoDocumentoSuelto(merchant);
    if (modoSuelto === 'no') {
      return res.status(409).json({
        // SCRUM-1713 (c.21583, punto 2): si lo que lo deja sin emitir es su respuesta del SII, el
        // código lo dice (`sii_declarado` / `sii_no_consta`); con el flag apagado, el de siempre.
        error: motivoSiiSinEmision(merchant) ?? ERROR_MODO_SIN_FACTURA,
        message: 'En este modo no se emiten facturas.',
      });
    }

    const val = validarFacturaSuelta(req.body);
    if (!val.ok) return res.status(400).json({ error: val.error, message: val.message });

    // TENENCIA (regla 2): el cliente tiene que ser DE ESTE merchant. Sin esto, un id ajeno
    // emitiría una factura a nombre del cliente de otro — y una factura emitida no se borra.
    // SCRUM-729 · el `select` se ensancha a los cinco campos que se congelan: aquí el congelado
    // sale a COSTE CERO, porque esta consulta de tenencia ya se hacía. Ni un viaje más.
    const customer = await prisma.customer.findFirst({
      where: { id: val.customerId, merchantId: req.merchantId },
      select: { id: true, name: true, legalName: true, taxId: true, email: true, phone: true, tipoDestinatario: true }, // SCRUM-1051g: + tipoDestinatario
    });
    if (!customer) {
      return res.status(404).json({ error: ERROR_CLIENTE_INVALIDO, message: 'Ese cliente no existe.' });
    }

    const bd = calcVatBreakdown(val.lineas);
    const total = (bd.base + bd.cuota).toFixed(2);

    // SCRUM-246 · ANTES de pedir número: si no hay nada que cobrar no se emite y la serie ni se
    // entera. Comprobarlo después obligaría a deshacer una factura ya numerada, que es el hueco
    // que hay que justificar ante Hacienda.
    exigirLineasFacturables(val.lineas);
    // SCRUM-771 · y que el tipo de IVA EXISTA. Mismo sitio y misma razón que la línea de
    // arriba: ANTES de pedir número, nunca después. Deriva de `invalidTipoIva`; aquí no
    // hay segunda lista de tipos. El emisor no lo comprueba, y no se toca (regla 38).
    exigirTiposDeIvaEmitibles(val.lineas);
    // SCRUM-1051d · y que la CAUSA (si la línea trae una) esté en la lista activa: el mismo portón
    // que la boca de cobro (`lib/invoicing.ts`), en el mismo sitio y ANTES de pedir número.
    exigirCausaLineaEmitible(val.lineas);
    // SCRUM-1051g · y si hay líneas S2, el cliente tiene que tener NIF válido y ser EMPRESARIO
    // (GO de regla 40, c.21750 punto 3). Mismo sitio y misma razón: ANTES de pedir número.
    exigirDestinatarioParaIsp(val.lineas, customer);

    const emisorCongelado = congelarEmisorDesdeFicha(merchant); // SCRUM-665 · sin viaje extra

    const invoice = await prisma.$transaction(async (tx) =>
      emitInvoice(tx, {
        merchantId: req.merchantId!,
        customerId: customer.id,
        total,
        currency: merchant.defaultCurrency || 'EUR',
        type: 'F1',
        lines: val.lineas,
        quoteId: null, // ESTO es la factura suelta
        actor: actorDeRequest(req),
        origen: 'C7-suelta', // SCRUM-347: nace sin presupuesto ni albarán detrás (A0.5)
        clienteCongelado: congelarDesdeFicha(customer), // SCRUM-729 · sin viaje extra
        emisorCongelado,
        // SCRUM-1787i (GO c.22325 ③, c.22331) · sin `dueDate` en el cuerpo, expedición + 30 días.
        dueDate: vencimientoDeLaSuelta(val.dueDate, new Date()),
        payMethods: val.payMethods ?? formasDePagoACongelar({ presupuesto: null, merchant, importe: Number(total), moneda: merchant.defaultCurrency || 'EUR' }) ?? undefined, // SCRUM-1787s (c.22401 ②): sin las del cuerpo, las activas hoy
      }),
    );

    // El gate ya lo impide, pero el modo se resuelve DOS veces (aquí y dentro de
    // `allocateInvoiceNumber`) y entre medias hay una transacción: si de la serie sale un J-, el
    // documento NO es lo que dice el botón. Se rechaza en vez de entregarlo. Cinturón y tirantes,
    // igual que en `facturar-parcial`.
    //
    // SCRUM-346 · EL CINTURÓN SE RAMIFICA, NO SE AFLOJA. Un `J-` solo es un fallo cuando el
    // veredicto prometía FACTURA: ahí el documento no es lo que decía el botón y se rechaza.
    // En el camino de justificante ese `J-` es EXACTAMENTE lo correcto —`emitInvoice` ya le pone
    // `type: 'JUST'`—, y seguir rechazándolo sería el bug, no la protección.
    if (modoSuelto === 'factura' && isReceiptNumber(invoice.number)) {
      console.error('[POST /admin/invoices] serie J- con el gate de FACTURA abierto — invoice', invoice.id);
      return res.status(409).json({
        error: ERROR_MODO_SIN_FACTURA,
        message: 'En este modo no se emiten facturas.',
      });
    }

    // Sellado FUERA de la transacción y por el punto ÚNICO (SCRUM-205). No lanza: si falla, la
    // factura se queda `pendiente_de_sellado` y en ese estado no produce PDF ni QR (SCRUM-206).
    // Un fallo aquí NO revierte la emisión — deshacerla iría contra la regla 29.
    // SCRUM-1779f · el AVISO de fallo sale SOLO con `pendiente_de_sellado` (GO SCRUM-1779 c.22285), el
    // criterio de `quotesAdmin.routes.ts`: `no_aplica` (SIF OFF, sin NIF, fuera de ES) NO es un fallo.
    // `veriFactu` sigue siendo «tiene sello»: false sin sello, nunca true sin él.
    const estadoSellado = (await sellarTrasEmision(invoice, merchant, prisma)).estado;
    const sellada = estadoSellado === SELLADO_HECHO;

    // ⚠️ AQUÍ NO SE AUDITA, Y ES DELIBERADO. `factura_emitida` es acción BLOQUEANTE y la escribe
    // `allocateInvoiceNumber` DENTRO de la transacción (SCRUM-207: «aquí se escribe, y no es un
    // detalle de sitio»). Añadir un `recordAudit` aquí duplicaría el hecho y, encima, en su
    // variante fire-safe: un registro fiscal que se puede perder sin que nadie se entere.
    //
    // HALLAZGO DECLARADO, no arreglado: el camino queda registrado como **C7**, igual que la
    // recapitulativa y el albarán parcial, porque `emitInvoice` lo fija. Distinguir la suelta
    // exigiría cambiar la firma del emisor compartido — o sea, tocar el camino de emisión, que es
    // STOP (regla 38). Se dice en la entrada en vez de hacerlo de paso.

    return res.status(201).json({
      ok: true,
      factura: {
        id: invoice.id,
        number: invoice.number,
        total: invoice.total.toString(),
        currency: invoice.currency,
      },
      veriFactu: sellada,
      ...(estadoSellado === SELLADO_PENDIENTE ? { message: 'Se emitió la factura, pero falló su registro VeriFactu. Revísalo antes de entregarla.' } : {}),
    });
  } catch (err: any) {
    if (esErrorSinLineas(err)) {
      return res.status(409).json({ error: ERROR_SIN_LINEAS, message: COPY_ADMIN_SIN_LINEAS });
    }
    // SCRUM-2018 · una línea con un gasto ya facturado: tampoco se ha emitido ni consumido número.
    if (esErrorGastoYaFacturado(err)) {
      return res.status(409).json({ error: ERROR_GASTO_YA_FACTURADO, gastoIds: err.gastoIds });
    }
    // SCRUM-1051g · el rechazo del destinatario ISP. `message` sólo cuando hay texto firmado:
    // P4 (sin NIF) y, desde 1051h, P5 (no es empresario, c.21761).
    if (esErrorDestinatarioIsp(err)) {
      return res.status(422).json(err.mensaje ? { error: err.code, message: err.mensaje } : { error: err.code });
    }
    console.error('[POST /admin/invoices]', err?.message || err);
    return res.status(500).json({ error: 'internal_error' });
  }
});

/**
 * GET /admin/invoices/:id
 */
router.get('/:id', async (req, res) => {
  try {
    const id = Number(req.params.id);
    if (!cabeEnColumnaInt(id)) {
      return res.status(400).json({ error: 'invalid_id' });
    }

    // SCRUM-1397 · la misma puerta que la lista. La ajena contesta igual que la que no existe.
    if (!(await puedeVerLaFactura(quienPide(req), id))) {
      return res.status(404).json({ error: 'not_found' });
    }

    const invoice = await getInvoiceDetailAdmin(id, req.merchantId); // A21.3: scoped
    if (!invoice) {
      return res.status(404).json({ error: 'not_found' });
    }

    // V0-0: la pantalla del merchant demo muestra la marca de agua DEMO
    // WA-0b: estado de entrega del último WhatsApp de esta factura (chip)
    const waDelivery = await getDeliveryStatus(req.merchantId, 'invoice', id);
    // SCRUM-85: token OPACO para que el frontend construya /pay/invoice sin usar chargeId.
    const payToken = invoice.chargeId ? await ensureChargeReceiptToken(invoice.chargeId, prisma) : null;
    // SCRUM-597 (DOC-07): quién lleva este documento. Viaja SIEMPRE, y una lista vacía significa
    // «sin asignar» — que es como está hoy todo lo que existe, y se comporta igual que siempre.
    const asignados = await leerAsignadosDeDocumento(
      prisma as unknown as ClienteDeAsignacionDeDocumento, 'invoice', id,
    );
    // SCRUM-885b · ¿le llegó al cliente el documento de ESTE cobro? Los mismos hechos que la fila del
    // trabajo, para que la ficha deje el aviso FIJO: el toast de «Confirmar Bizum» dura 3 s.
    const envioDocumento = await envioDelDocumentoDeLaFactura(req.merchantId!, invoice.chargeId);
    // SCRUM-1787o · ¿salió ESTA factura por correo? Para que «Enviada» no sepa solo del WhatsApp.
    const correoEnviado = await correoDeLaFacturaSalio(req.merchantId!, id);
    // SCRUM-1532d · la ficha solo ofrece «Cancelar cobro» con el cobro `pending`: necesita saber su estado.
    const estadoDelCobro = await estadoDelCobroDeLaFactura(req.merchantId!, invoice.chargeId);
    // SCRUM-1316l · con qué medio la ficha enseña T4 si hay línea al 10 %: lo dice el servidor (regla 22).
    const metodosConAvisoIvaAlDiez = METODOS_CON_AVISO_IVA_10;
    // SCRUM-2190j · rectificada por el importe entero y sin cobrar: ya no se debe. El mismo campo que la ficha del trabajo.
    const rectificadaPorElTotal = invoice.status !== 'paid' && (await rectificadasSinCobrar([req.merchantId!], id)).length > 0;
    const cuerpo = { ...invoice, demo: isDemoMerchant({ id: req.merchantId }), waDelivery, payToken, asignados, envioDocumento, correoEnviado, estadoDelCobro, metodosConAvisoIvaAlDiez, rectificadaPorElTotal };
    // SCRUM-1762am · al operario, la lista cerrada. Este detalle arrastra el presupuesto de origen entero
    // (`include: { quote: true }`), el QR con el importe y el enlace de cobro: nada de eso está en ella.
    res.json(veEconomiaDelNegocio(req.userRole) ? cuerpo : facturaDeFichaSinDinero(cuerpo as unknown as Record<string, unknown>));
  } catch (err) {
    console.error('[GET /admin/invoices/:id]', err);
    res.status(500).json({ error: 'internal_error' });
  }
});

/**
 * SCRUM-885b · `null` si la factura no tiene cobro o su cobro no está pagado: todavía no había nada
 * que enviar. Sólo lectura, con `select` y filtrado por `merchantId` (regla 2): nada se envía desde aquí.
 */
async function envioDelDocumentoDeLaFactura(merchantId: number, chargeId: number | null) {
  if (chargeId == null) return null;
  const cobro = await prisma.charge.findFirst({
    where: { id: chargeId, merchantId }, // regla 2
    select: { status: true, customer: { select: { email: true } } },
  });
  if (cobro?.status !== 'paid') return null;
  const filasWhatsapp = await prisma.whatsAppMessage.findMany({
    where: { merchantId, relatedType: 'charge', relatedId: chargeId }, // regla 2
    select: { status: true, createdAt: true },
  });
  return envioDelDocumento({ clienteEmail: cobro.customer?.email, filasWhatsapp });
}

/**
 * SCRUM-1532d · el estado del cobro de la factura, o `null` si no tiene. Sólo lectura, con `select` y
 * filtrado por `merchantId` (regla 2).
 */
async function estadoDelCobroDeLaFactura(merchantId: number, chargeId: number | null): Promise<string | null> {
  if (chargeId == null) return null;
  const cobro = await prisma.charge.findFirst({
    where: { id: chargeId, merchantId }, // regla 2
    select: { status: true },
  });
  return cobro?.status ?? null;
}

/**
 * SCRUM-1787o · las filas que `sendInvoiceEmail` deja en `email_messages` por cada intento de
 * mandar ESTA factura (automático al cobrar o el botón manual). Sólo lectura, filtrado por
 * `merchantId` (regla 2). La regla de qué cuenta como «salió» vive en `correoDelDocumentoSalio`.
 */
async function correoDeLaFacturaSalio(merchantId: number, invoiceId: number): Promise<boolean> {
  const filas = await prisma.emailMessage.findMany({
    where: { merchantId, relatedType: 'invoice', relatedId: invoiceId }, // regla 2
    select: { status: true },
  });
  return correoDelDocumentoSalio(filas);
}

/**
 * POST /admin/invoices/:id/payment-anomaly — A21.2 (V4/V5)
 * F1 = NADA automático: si llegó un importe DISTINTO, la factura sigue pending
 * y aquí solo se ANOTA (ficha 360) para la decisión manual del pro (runbook O).
 */
router.post('/:id/payment-anomaly', requireRole('admin'), async (req, res) => {
  try {
    const id = Number(req.params.id);
    const amount = Number(req.body?.amount);
    if (!cabeEnColumnaInt(id) || !Number.isFinite(amount) || amount < 0) {
      return res.status(400).json({ error: 'invalid_input' });
    }
    const invoice = await prisma.invoice.findFirst({
      where: { id, merchantId: req.merchantId },
      select: { id: true, number: true, total: true, currency: true, customerId: true },
    });
    if (!invoice) return res.status(404).json({ error: 'not_found' });

    const total = Number(invoice.total);
    const diff = Math.round((amount - total) * 100) / 100;
    const kind = diff < 0 ? 'parcial' : 'sobrepago';
    const detail = diff < 0
      ? `Recibidos ${formatImporteEs(amount)} de ${formatMoneyEs(total, invoice.currency)} (faltan ${formatImporteEs(Math.abs(diff))}). La factura sigue pendiente — decide: esperar el resto o ajustar con el cliente.`
      : `Recibidos ${formatMoneyEs(amount, invoice.currency)} (sobran ${formatImporteEs(diff)}). Anota la devolución manual de la diferencia antes de marcarla pagada.`;

    recordCustomerEvent({
      merchantId: req.merchantId,
      customerId: invoice.customerId,
      type: 'payment_anomaly',
      title: `⚠️ Importe distinto en ${invoice.number} (${kind})`,
      detail,
    });
    return res.json({ ok: true, kind, message: detail });
  } catch (err) {
    console.error('[POST /admin/invoices/:id/payment-anomaly]', err);
    return res.status(500).json({ error: 'internal_error' });
  }
});

// SCRUM-1647f (CSP paso 2, tramo J1) · el botón «Imprimir / PDF» del paquete de disputa llevaba un
// `onclick="window.print()"`: con `script-src 'self'` aplicada (SCRUM-1637, paso 3) dejaría de imprimir.
// El guion es una cadena CONSTANTE, sin datos de la petición (un nonce no protegería nada que viajara
// dentro), servida desde 'self' por ESTE router y con el MISMO `requireRole('admin')` que la página.
// Vive aquí y no en un fichero aparte porque un fichero nuevo en este directorio es carril S1, y
// `public/**` es S2. Dos tramos de ruta: ni `/:id` ni `/:id/<algo>` la pisan. Sin huella (`?v=`):
// `private, no-cache`, porque es un recurso de sesión y Cloudflare guarda los `.js` por defecto.
export const IMPRIMIR_JS = String.raw`(function(){
'use strict';
document.addEventListener('click',function(e){
  var b=e.target&&e.target.closest?e.target.closest('[data-accion="imprimir"]'):null;
  if(b)window.print();
});
})();
`;
export const RUTA_IMPRIMIR_JS = '/js/imprimir.js';
router.get(RUTA_IMPRIMIR_JS, requireRole('admin'), (_req, res) => {
  res.setHeader('Content-Type', 'application/javascript; charset=utf-8');
  res.setHeader('Cache-Control', 'private, no-cache');
  return res.send(IMPRIMIR_JS);
});

// SCRUM-1756e (CSP paso 3, fila J1) · el paquete de disputa llevaba un `<style>` y cuatro `style=` en
// línea: con `style-src 'self'` aplicada se pintaría sin ese CSS. La hoja es el `<style>` de antes TAL
// CUAL, más una clase por cada `style=` con las mismas declaraciones, al final para que ganen a `th` y
// `.sub` como ganaba el atributo. Mismo patrón que el guion de arriba: constante, servida por ESTE
// router, con el MISMO `requireRole('admin')` que la página y `private, no-cache`.
export const DISPUTA_CSS = `
  body{font-family:Inter,system-ui,sans-serif;color:#0f1c17;margin:0;padding:32px;max-width:820px;margin:0 auto}
  h1{font-size:22px;margin:0 0 2px} .sub{color:#6b756f;font-size:13px;margin:0 0 22px}
  h2{font-size:15px;border-bottom:2px solid #e7e9e5;padding-bottom:6px;margin:26px 0 10px}
  table{width:100%;border-collapse:collapse;font-size:13px}
  td,th{padding:6px 8px;border-bottom:1px solid #f1f2ee;text-align:left;vertical-align:top}
  th{color:#6b756f;font-weight:600;width:220px}
  .sig{max-width:340px;border:1px solid #e7e9e5;border-radius:8px;padding:8px;background:#fff}
  .badge{display:inline-block;background:#ecfdf5;color:#166534;font-weight:700;border-radius:999px;padding:3px 12px;font-size:12px}
  .print{position:fixed;top:16px;right:16px;background:#16a34a;color:#fff;border:none;border-radius:10px;padding:10px 18px;font-weight:700;cursor:pointer}
  @media print{.print{display:none} body{padding:0}}
  .disputa-col-fecha{width:170px}
  .disputa-col-tipo{width:110px}
  .disputa-col-estado{width:110px}
  .disputa-pie{margin-top:26px}
`;
export const RUTA_DISPUTA_CSS = '/css/disputa.css';
router.get(RUTA_DISPUTA_CSS, requireRole('admin'), (_req, res) => {
  res.setHeader('Content-Type', 'text/css; charset=utf-8');
  res.setHeader('Cache-Control', 'private, no-cache');
  return res.send(DISPUTA_CSS);
});

/**
 * GET /admin/invoices/:id/dispute-package — A21.1 (R14)
 * Paquete de evidencia de disputa en 1 clic: HTML imprimible (→ PDF con el
 * navegador) con TODO lo que el banco pide: presupuesto firmado + evidencia de
 * aceptación (ts/IP/UA) + justificante/factura + registro de mensajes WhatsApp.
 */
router.get('/:id/dispute-package', requireRole('admin'), async (req, res) => {
  try {
    const id = Number(req.params.id);
    if (!cabeEnColumnaInt(id)) return res.status(400).json({ error: 'invalid_id' });

    const invoice = await prisma.invoice.findFirst({
      where: { id, merchantId: req.merchantId },
      include: {
        // SCRUM-1726 (D1): `timezone`, para que las fechas de la hoja vayan en la zona del negocio.
        merchant: { select: { name: true, legalName: true, taxId: true, address: true, timezone: true } },
        customer: { select: { id: true, name: true, phone: true, email: true } },
        quote: true,
        charge: { select: { id: true, method: true, intentId: true, reference: true, status: true } },
      },
    });
    if (!invoice) return res.status(404).json({ error: 'not_found' });

    const quote = invoice.quote;
    // SCRUM-1576b · el paquete es la evidencia de ESTE documento: su cliente es el congelado al
    // emitir (nombre, teléfono y email), no la ficha de hoy. La viva sólo si es anterior al escritor.
    const cliente = clienteDelDocumento(invoice, invoice.customer);
    const messages = await prisma.whatsAppMessage.findMany({
      where: {
        merchantId: req.merchantId,
        OR: [
          ...(invoice.quoteId ? [{ relatedType: 'quote', relatedId: invoice.quoteId }] : []),
          { relatedType: 'invoice', relatedId: invoice.id },
          ...(invoice.chargeId ? [{ relatedType: 'charge', relatedId: invoice.chargeId }] : []),
        ],
      },
      orderBy: { createdAt: 'asc' },
      take: 100,
    });

    const esc = (v: unknown) => String(v ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
    // SCRUM-1726 (D1, firmada en SCRUM-1656 c.21724): las fechas que lee el banco son las que vivió
    // el cliente, en la zona del negocio. Sin zona guardada, UTC (decisión A de `zonaDelMerchant`).
    const zonaDelNegocio = zonaDelMerchant(invoice.merchant);
    const fD = (d: Date | string | null | undefined) => d ? new Date(d).toLocaleString('es-ES', { dateStyle: 'long', timeStyle: 'short', timeZone: zonaDelNegocio }) : '—';
    const money = (n: unknown, cur?: string) => formatMoneyEs(Number(n ?? 0), cur || invoice.currency);
    const ev = (quote?.evidence ?? {}) as Record<string, unknown>;
    // SCRUM-1726 (texto 6, firmado en SCRUM-1656 c.21724 sobre c.21722): «de la factura»; «del
    // justificante» se queda sólo para un `J-` antiguo. Los dos literales enteros, byte a byte.
    const pieDeLaHoja = isReceiptNumber(invoice.number)
      ? 'PDF del presupuesto firmado y del justificante: disponibles desde el panel (se adjuntan a la respuesta de la disputa).'
      : 'PDF del presupuesto firmado y de la factura: disponibles desde el panel (se adjuntan a la respuesta de la disputa).';

    const html = `<!doctype html><html lang="es"><head><meta charset="utf-8"/>
<title>Paquete de disputa · ${esc(invoice.number)}</title>
<link rel="stylesheet" href="/admin/invoices${RUTA_DISPUTA_CSS}"/>
<script src="/admin/invoices${RUTA_IMPRIMIR_JS}"></script></head><body>
<button class="print" data-accion="imprimir">🖨 Imprimir / PDF</button>
<h1>Paquete de evidencia de disputa</h1>
<p class="sub">${esc(invoice.merchant?.legalName || invoice.merchant?.name)} · generado el ${fD(new Date())} · documento ${esc(invoice.number)}</p>

<h2>1 · Aceptación del presupuesto (firma y evidencia)</h2>
<table>
  <tr><th>Presupuesto</th><td>#${esc(quote ? numeroQueImprimeElPapel(quote) : '—')} · ${quote ? money(quote.total, quote.currency) : '—'}</td></tr>
  <tr><th>Aceptado el</th><td>${fD(quote?.acceptedAt)}</td></tr>
  <tr><th>Canal de aceptación</th><td>${esc(quote?.decisionChannel ?? '—')}</td></tr>
  <tr><th>Evidencia técnica</th><td>${['ts','ip','ua','method','typedName'].filter(k => ev[k]).map(k => `<strong>${k.toUpperCase()}</strong>: ${esc(ev[k])}`).join('<br/>') || '—'}</td></tr>
  <tr><th>Firma del cliente</th><td>${quote?.signatureUrl ? `<img class="sig" src="${esc(quote.signatureUrl)}" alt="firma"/>` : (ev.method === 'checkbox' || ev.typedName ? 'Aceptación expresa sin trazo ("Acepto sin firmar") — ver evidencia técnica' : '—')}</td></tr>
  <tr><th>Comentario del cliente</th><td>${esc(quote?.decisionComment ?? '—')}</td></tr>
</table>

<h2>2 · Documento de cobro</h2>
<table>
  <tr><th>Número</th><td>${esc(invoice.number)} <span class="badge">${esc(invoice.status.toUpperCase())}</span></td></tr>
  <tr><th>Emitido</th><td>${fD(invoice.createdAt)}</td></tr>
  <tr><th>Importe</th><td>${money(invoice.total)}</td></tr>
  <tr><th>Pagado el</th><td>${fD(invoice.paidAt)}</td></tr>
  <tr><th>Cliente</th><td>${esc(cliente.name)} · ${esc(cliente.phone ?? '')} ${esc(cliente.email ?? '')}</td></tr>
</table>

<h2>3 · Cobro y referencia del procesador</h2>
<table>
  <tr><th>Método</th><td>${esc(metodoDeUnCobro(invoice) ?? ROTULO_SIN_METODO)}</td></tr>
  <tr><th>Referencia (payment intent)</th><td>${esc(invoice.charge?.intentId ?? invoice.charge?.reference ?? '—')}</td></tr>
  <tr><th>Estado del cobro</th><td>${esc(invoice.charge?.status ?? '—')}</td></tr>
</table>

<h2>4 · Registro de mensajes WhatsApp (entrega y lectura)</h2>
<table>
  <tr><th class="disputa-col-fecha">Fecha</th><th class="disputa-col-tipo">Tipo</th><th>Plantilla / doc</th><th class="disputa-col-estado">Estado</th></tr>
  ${messages.length ? messages.map((m) => `<tr>
    <td>${fD(m.createdAt)}</td><td>${esc(m.type)}</td>
    <td>${esc(m.templateName ?? '—')} · ${esc(m.relatedType ?? '')} ${esc(m.relatedId ?? '')}</td>
    <td><strong>${esc(m.status)}</strong></td></tr>`).join('') : '<tr><td colspan="4">Sin mensajes registrados</td></tr>'}
</table>

<p class="sub disputa-pie">La aceptación queda registrada con marca de tiempo, IP y dispositivo en el momento de la firma.
${pieDeLaHoja}</p>
</body></html>`;

    return res.status(200).type('html').send(html);
  } catch (err) {
    console.error('[GET /admin/invoices/:id/dispute-package]', err);
    return res.status(500).json({ error: 'internal_error' });
  }
});

/**
 * POST /admin/invoices/bulk-paid
 * Marca múltiples facturas como pagadas en una sola operación.
 * Body: { ids: number[], paidAt?: string }
 *
 * SCRUM-397 · LA FECHA LA DICE QUIEN MARCA, no el reloj. Antes iba `new Date()` a fuego, así que
 * conciliar el 2 de abril un pago del 31 de marzo lo fechaba en ABRIL -- cruce de trimestre, y con
 * criterio de caja el euro declarado en el periodo que no toca. En LOTE, multiplicado por la
 * seleccion.
 *
 * UNA fecha para todo el lote, y es decision escrita: la accion ES una sola afirmacion. Si se
 * cobraron en dias distintos son dos hechos y van en dos operaciones. Lo que no puede pasar es que
 * el producto ponga la misma fecha SIN que nadie lo haya dicho.
 */
router.post('/bulk-paid', requireRole('admin'), async (req, res) => {
  try {
    const ids: number[] = Array.isArray(req.body?.ids) ? req.body.ids.map(Number).filter(cabeEnColumnaInt) : [];
    if (ids.length === 0) return res.status(400).json({ error: 'no_ids' });
    if (ids.length > 100) return res.status(400).json({ error: 'too_many', max: 100 });

    // Sin fecha en el cuerpo -> hoy. Eso NO es el defecto: es el valor por defecto que la pantalla
    // propone y la persona puede cambiar. El defecto era que no se podia cambiar.
    // SCRUM-1093 · el «hoy» que decide si la fecha es futura es el del MERCHANT, como en
    // chargesAdmin (confirm-bizum) y en el webhook (SCRUM-1301). Sin zona, entre las 00:00 y las
    // 02:00 de Madrid la fecha de hoy salía «futura». El lote sólo toca facturas de
    // `req.merchantId` (el `where` de abajo), así que la zona es la del merchant de la sesión.
    const m = await prisma.merchant.findUnique({ where: { id: req.merchantId }, select: { timezone: true } });
    const fecha = resolverFechaDeCobro(req.body?.paidAt, new Date(), zonaDelMerchant(m));
    if (!fecha.ok) return res.status(400).json({ error: fecha.error, message: fecha.message });

    // SCRUM-1732 (opción A; cruce J2→J1 autorizado por el orquestador J, 16-nov) · las facturas que
    // el lote VA a marcar, leídas con el mismo `where`, para apuntar después su fila en
    // `invoice_payments` (por el total: el lote no admite importes parciales). `updateMany` no
    // devuelve filas. Si una cambia entre esta lectura y la escritura, el único (invoice_id,
    // charge_id) y la relectura de abajo impiden apuntar lo que no se marcó.
    // SCRUM-2190i · rectificada por el importe entero y sin cobrar: ya no se debe. Se queda fuera, como la anulada.
    const rectificadas = await originalesRectificadas([req.merchantId!]);
    const aMarcar = await prisma.invoice.findMany({
      where: { id: { in: ids }, NOT: { id: { in: rectificadas } }, merchantId: req.merchantId, status: { notIn: [...NO_SE_MARCAN_PAGADAS_EN_LOTE] } },
      select: { id: true, lines: true },
    });

    // SCRUM-1316l · el lote no lleva medio de cobro, y con una línea al 10 % declararlo es obligatorio
    // (SCRUM-1316 c.22438). Esas facturas se QUEDAN FUERA y se devuelven con el T3 firmado: el resto se
    // marca como siempre. Las líneas de una factura emitida no cambian (regla 29), así que leerlas antes
    // de escribir no abre carrera.
    const sinMetodo = aMarcar.filter((x) => llevaLineaAlDiez((x as { lines?: unknown }).lines)).map((x) => x.id);

    const result = await prisma.invoice.updateMany({
      where: {
        id: { in: ids },
        // SCRUM-1316l · las de línea al 10 % (sin medio) se quedan fuera; el filtro va APARTE para que
        // el lote siga siendo `id: { in: ids }` (lo lee el escáner de `scrum397`).
        // Literal (sin spread condicional): el censo SCRUM-289 tiene que poder leer qué filtra. Con
        // `sinMetodo` vacío, `NOT: { id: { in: [] } }` no excluye nada.
        NOT: { id: { in: sinMetodo } },
        AND: [{ id: { notIn: rectificadas } }], // SCRUM-2190i
        merchantId: req.merchantId,
        // SCRUM-496 · ANTES decia `{ not: 'paid' }`, y eso INCLUIA `annulled`: una factura dada de
        // baja ante la AEAT —con su registro de anulacion sellado y encadenado— podia volver a
        // salir como COBRADA, y por `updateMany`, sin auditoria por fila. Es el mismo defecto que
        // SCRUM-153 cerro en la puerta de UNA factura, que seguia abierto en la de CIEN.
        //
        // El conjunto se CONSUME de `invoiceAdmin.ts`, donde vive la guarda de una sola factura: no
        // se escribe aqui una segunda lista de estados, que es como dos puertas acaban discrepando.
        status: { notIn: [...NO_SE_MARCAN_PAGADAS_EN_LOTE] },
      },
      data: { status: 'paid', paidAt: fecha.fecha },
    });

    // SCRUM-1732 · una fila por factura marcada, releída: solo las que quedaron `paid` con ESTA fecha.
    if (aMarcar.length) {
      const marcadas = await prisma.invoice.findMany({
        where: { id: { in: aMarcar.map((x) => x.id).filter((id) => !sinMetodo.includes(id)) }, merchantId: req.merchantId, status: 'paid', paidAt: fecha.fecha },
        select: { id: true, total: true, chargeId: true },
      });
      for (const inv of marcadas) {
        await apuntarCobroDeFactura(prisma, {
          merchantId: req.merchantId!, invoiceId: inv.id, chargeId: inv.chargeId ?? null,
          importe: Number(inv.total), fechaCobro: fecha.fecha,
          fechaOrigen: fecha.origen === 'declarada' ? 'declarada' : 'marcado', metodo: null, tipo: 'cobro',
        }).catch((e) => console.error(`[bulk-paid] SCRUM-1732 no se pudo apuntar el cobro de la factura ${inv.id}:`, e?.message || 'error desconocido'));
        // SCRUM-1803 · su cobro `pending` se cierra con la fecha del lote; el lote no lleva medio, así
        // que `method` no se toca. Una factura por iteración: el lote no es transaccional y el
        // `updateMany` de arriba (lo leen 289/397 por su texto) no se mueve.
        await cerrarCobroDeFacturaPagada(req.merchantId!, inv.chargeId, fecha.fecha, null, { origen: 'marcar_pagado_manual', via: 'bulk', invoiceId: inv.id })
          .catch((e) => console.error(`[bulk-paid] SCRUM-1803 no se pudo cerrar el cobro de la factura ${inv.id}:`, e?.message || 'error desconocido'));
      }
      // SCRUM-2190l · el «cobrado» de sus trabajos, como en la puerta de UNA: sin await, un fallo no rompe el marcado.
      recalcJobCobradoForInvoices(marcadas.map((x) => x.id)).catch((e) => console.error('[bulk-paid] SCRUM-2190l recalc totalCobrado:', e?.message || 'error desconocido'));
    }

    // A11.1 (S2): marcar pagado a mano queda auditado (quién, desde dónde, qué)
    recordAudit({
      merchantId: req.merchantId, teamMemberId: req.teamMemberId ?? null,
      action: 'marcar_pagado_manual', entityType: 'invoice',
      // SCRUM-397: queda escrito que la fecha la AFIRMO una persona (y si la eligio o la heredo
      // de por defecto), no que el sistema la dedujo.
      meta: { ids, ...(sinMetodo.length ? { sinMetodo } : {}), updated: result.count, via: 'bulk', paidAt: fecha.fecha.toISOString(), fechaOrigen: fecha.origen }, ip: requestIp(req),
    });

    return res.json(sinMetodo.length
      ? { ok: true, updated: result.count, sinMetodo, message: COPY_METODO_OBLIGATORIO_IVA_10 }
      : { ok: true, updated: result.count });
  } catch (err) {
    console.error('[POST /admin/invoices/bulk-paid]', err);
    return res.status(500).json({ error: 'internal_error' });
  }
});

/**
 * PUT /admin/invoices/:id/status
 * Cambia el estado (pending / paid / expired) – lo usa el botón del BO.
 */
/**
 * PUT /admin/invoices/:id/tags — SCRUM-595 (DOC-05) · las etiquetas de la factura.
 *
 * 🔴 ESTO NO ABRE UNA PUERTA DE EDICION SOBRE UNA FACTURA EMITIDA (regla 29). Escribe UN campo
 * que no es el documento —ni numero, ni total, ni lineas, ni sello, ni PDF— y el porque, con sus
 * medidas, vive junto a `setInvoiceTags` en `invoiceAdmin.ts`. Es la misma familia que
 * `/:id/status`, que ya escribe sobre facturas emitidas sin tocarlas.
 *
 * ⚠️ Y NO ROZA EL GUARD DE SCRUM-289b, que vigila otra cosa: que el ENTRYPOINT DE ALTA
 * (`POST /`) no edite ni borre, y que la COLECCION no acepte patch/put/delete. Esta ruta va por
 * `:id`, que es donde ya viven `rectify` y `annul`.
 */
router.put('/:id/tags', requireRole('admin'), async (req, res) => {
  try {
    const id = Number(req.params.id);
    if (!cabeEnColumnaInt(id)) return res.status(400).json({ error: 'invalid_id' });
    // 🔴 SE VALIDA ESTRICTO, Y NO ES CELO: `normalizarTags` convierte en `null` cualquier cosa que
    // no sea una lista —es su suelo, y es el correcto para un formulario—, pero en ESTA ruta ese
    // suelo seria destructivo: un cuerpo mal formado BORRARIA las etiquetas y devolveria `ok`. Un
    // 400 dice que no se ha guardado; un 200 sobre un borrado accidental, no.
    const bruto = (req.body ?? {}).tags;
    if (bruto !== null && !Array.isArray(bruto)) {
      return res.status(400).json({ error: 'invalid_tags' });
    }
    const tocadas = await setInvoiceTags(req.merchantId, id, bruto);
    if (tocadas === 0) return res.status(404).json({ error: 'invoice_not_found' });
    return res.json({ ok: true });
  } catch (err) {
    console.error('[PUT /admin/invoices/:id/tags]', err);
    return res.status(500).json({ error: 'internal_error' });
  }
});

/**
 * PUT /admin/invoices/:id/status
 */
router.put('/:id/status', requireRole('admin'), async (req, res) => {
  try {
    const id = Number(req.params.id);
    if (!cabeEnColumnaInt(id)) {
      return res.status(400).json({ error: 'invalid_id' });
    }

    const status = String(req.body?.status || '').toLowerCase();
    if (!['pending', 'paid', 'expired'].includes(status)) {
      return res.status(400).json({ error: 'invalid_status' });
    }

    // SCRUM-441 · CÓMO dice el profesional que entró el dinero. OPCIONAL: si el cuerpo no lo trae,
    // esta ruta hace exactamente lo de siempre. Lo que llegue lo valida el DOMINIO contra `PAID_VIA`
    // (regla 22) — aquí no se reimplementa el conjunto cerrado, que es como se acaba teniendo dos.
    //
    // SCRUM-1609 (BUGS.md P3-PAIDAT-BO) · CUÁNDO entró el dinero, con el MISMO mecanismo que
    // `bulk-paid` (SCRUM-397, criterio firmado: no futura, sin límite hacia atrás) y la misma zona
    // del merchant (SCRUM-1093). Hasta aquí esta puerta escribía `new Date()` aunque el lote sí
    // aceptara la fecha: conciliar UNA transferencia vieja la fechaba hoy. Solo se mira al marcar
    // `paid` y solo si el cuerpo la trae: sin ella, esta ruta hace exactamente lo de antes —ni
    // siquiera lee el merchant—.
    const declarada = req.body?.paidAt;
    let fecha: { fecha: Date; origen: 'declarada' | 'ahora' } | null = null;
    if (status === 'paid' && declarada !== undefined && declarada !== null && declarada !== '') {
      const m = await prisma.merchant.findUnique({ where: { id: req.merchantId }, select: { timezone: true } });
      const r = resolverFechaDeCobro(declarada, new Date(), zonaDelMerchant(m));
      if (!r.ok) return res.status(400).json({ error: r.error, message: r.message });
      fecha = r;
    }
    // SCRUM-2190i · rectificada por el importe entero y sin cobrar: no se da por cobrada, igual que una anulada.
    // Un pago que YA entró se registra por sus puertas (`confirm-bizum`, los webhooks), que no pasan por aquí.
    if (status === 'paid' && (await rectificadasSinCobrar([req.merchantId!], id)).length) {
      return res.status(409).json(yaNoSeCobra('invoice_rectified'));
    }
    // Sin fecha declarada, la llamada es LITERALMENTE la de antes (la ancla `scrum441` por su texto).
    const updated = fecha
      ? await updateInvoiceStatusAdmin(id, status, req.merchantId, req.body?.paidVia, fecha.fecha)
      : await updateInvoiceStatusAdmin(id, status, req.merchantId, req.body?.paidVia);
    if (!updated) {
      return res.status(404).json({ error: 'not_found' });
    }

    // A11.1 (S2): pagado a mano / deshacer pago auditados con userId+IP
    // (doble click = sin cambio → sin audit duplicado, A21.3)
    if (!(updated as any).__unchanged && (status === 'paid' || status === 'pending')) {
      recordAudit({
        merchantId: req.merchantId, teamMemberId: req.teamMemberId ?? null,
        action: status === 'paid' ? 'marcar_pagado_manual' : 'deshacer_pago',
        entityType: 'invoice', entityId: id,
        // SCRUM-1609: como el lote, queda escrito qué fecha se guardó y si la AFIRMÓ una persona.
        meta: {
          via: 'status', number: (updated as any).number ?? null,
          ...(status === 'paid'
            ? { paidAt: (updated as any).paidAt ? new Date((updated as any).paidAt).toISOString() : null, fechaOrigen: fecha?.origen ?? 'ahora' }
            : {}),
        }, ip: requestIp(req),
      });
    }

    res.json(updated);
  } catch (err) {
    if (err instanceof UnpayNotAllowedError) {
      return res.status(409).json({ error: 'unpay_not_allowed', message: err.message });
    }
    // SCRUM-1316l · con una línea al 10 %, sin medio de cobro no se marca cobrada: T3 firmado.
    if (err instanceof MetodoDeCobroObligatorioError) {
      return res.status(422).json({ error: 'metodo_de_cobro_obligatorio', message: err.message });
    }
    console.error('[PUT /admin/invoices/:id/status]', err);
    res.status(500).json({ error: 'internal_error' });
  }
});

/**
 * POST /admin/invoices/:id/resend-whatsapp
 * Envía la factura por WhatsApp vía n8n (OnInvoiceSend)
 */
/**
 * POST /admin/invoices/:id/resend-whatsapp
 * Envía la factura por WhatsApp directamente via API de Meta.
 * Ya NO usa n8n.
 */
router.post('/:id/resend-whatsapp', requireRole('admin'), async (req, res) => {
  try {
    const id = Number(req.params.id);
    if (!cabeEnColumnaInt(id)) {
      return res.status(400).json({ ok: false, error: 'invalid_id' });
    }

    // Lógica compartida (asegura cobro + envía payment_request_es)
    // SCRUM-1514 (regla 2): sólo la factura del comercio de la sesión; la de otro da el 404 de abajo.
    const r = await sendInvoicePaymentRequest(id, { merchantId: req.merchantId });
    if (!r.ok) {
      // SCRUM-126: precondición real (nunca se intentó el envío) → status real, sin `sent`.
      // Este era el ÚNICO de los 9 endpoints de envío que trataba una política de envío
      // (opt-out/tope/demo) como error de servidor (502) — el resto ya usaba 200+soft-fail.
      // Se alinea: cualquier motivo que NO sea precondición pasa a 200 (ok:true, sent:false).
      if (r.reason === 'invoice_not_found') {
        return res.status(404).json({ ok: false, error: r.reason, message: 'Factura no encontrada.' });
      }
      // SCRUM-2190: precondición, no un envío que no salió. El mismo 409 que da `send-reminder`.
      if (r.reason === 'invoice_annulled' || r.reason === 'invoice_rectified') {
        return res.status(409).json({ ok: false, ...yaNoSeCobra(r.reason) });
      }
      if (r.reason === 'customer_missing_phone' || r.reason === 'invalid_phone_format') {
        const PRECONDITION_MESSAGES: Record<string, string> = {
          customer_missing_phone: 'Este cliente no tiene teléfono guardado — añádelo o envíale el enlace por email.',
          invalid_phone_format: 'El teléfono del cliente no tiene un formato válido.',
        };
        return res.status(400).json({ ok: false, error: r.reason, message: PRECONDITION_MESSAGES[r.reason] });
      }
      // Envío intentado, no salió (wa_opt_out/daily_cap/customer_daily_cap/demo_safe_numbers/
      // charge_creation_*/whatsapp_send_failed) — A20.5 (J5): charge_id/pay_token SIEMPRE
      // presentes para que la UI pueda ofrecer "Copiar enlace" aunque WhatsApp falle.
      const motivo = r.motivoDelEnvio ?? r.reason; // SCRUM-1478: el motivo REAL del envío (baja, tope…), que `reason` aplana
      const reason: SendFailureReason = motivo && motivo in SEND_FAILURE_MESSAGES ? (motivo as SendFailureReason) : 'whatsapp_send_failed';
      return res.status(200).json(falloDeEnvioDeFactura(reason, {
        charge_id: r.chargeId ?? null,
        pay_token: r.payToken ?? null, // SCRUM-85: el frontend debe construir /pay/invoice con ESTO, no charge_id
      }));
    }

    return res.json(sendSuccessBody({
      invoice_id: id,
      charge_id: r.chargeId,
      pay_token: r.payToken ?? null,
      to: r.to,
    }));
  } catch (err) {
    console.error('[POST /admin/invoices/:id/resend-whatsapp]', err);
    return res.status(500).json({ ok: false, error: 'internal_error' });
  }
});

/**
 * POST /admin/invoices/:id/send-email — A20.5 (J5): el fallback por email del
 * documento de cobro, disponible SIEMPRE que el WhatsApp falle (o a demanda).
 */
router.post('/:id/send-email', requireRole('admin'), async (req, res) => {
  try {
    const id = Number(req.params.id);
    if (!cabeEnColumnaInt(id)) return res.status(400).json({ ok: false, error: 'invalid_id' });

    const invoice = await prisma.invoice.findFirst({
      where: { id, merchantId: req.merchantId },
      include: { customer: { select: { email: true, name: true } } },
    });
    if (!invoice) return res.status(404).json({ ok: false, error: 'not_found' });
    // SCRUM-126: "customer_missing_email" (no "customer_without_email") — mismo código
    // que usa quotesAdmin.routes.ts para la misma condición en /admin/quotes/:id/send-email.
    if (!invoice.customer?.email) {
      return res.status(400).json({ ok: false, error: 'customer_missing_email', message: 'Este cliente no tiene email guardado.' });
    }

    const { sendInvoiceEmail } = await import('../../../messaging/domain/email.service');
    await sendInvoiceEmail({ invoiceId: id, toEmail: invoice.customer.email, toName: invoice.customer.name || undefined, prisma });
    return res.json(sendSuccessBody({ to: invoice.customer.email }));
  } catch (err: any) {
    console.error('[POST /admin/invoices/:id/send-email]', err?.message || err);
    // SCRUM-126: antes CUALQUIER fallo (incluido un simple error de Resend) devolvía 500
    // genérico — el único de los 9 endpoints sin rama de soft-fail. Se alinea con el
    // hermano de presupuestos (quotesAdmin.routes.ts): 200 + sent:false, salvo que sea
    // realmente la factura la que no existe (defensivo: el caller ya la comprobó arriba).
    if (err?.message === 'invoice_not_found') return res.status(404).json({ ok: false, error: 'not_found' });
    return res.status(200).json(falloDeEnvioDeFactura('email_send_failed'));
  }
});

/**
 * POST /admin/invoices/:id/send-reminder
 * Envía manualmente un recordatorio de pago al cliente.
 * Con charge: ventana de 24 h primero (botón «Pagar ahora»), y si está cerrada, payment_request_es
 * (SCRUM-1726, D3). Sin charge: texto libre.
 * Actualiza el campo reminder7SentAt o reminder14SentAt según corresponda.
 */
router.post('/:id/send-reminder', requireRole('admin'), async (req, res) => {
  try {
    const id = Number(req.params.id);
    if (!cabeEnColumnaInt(id)) return res.status(400).json({ error: 'invalid_id' });

    const invoice = await prisma.invoice.findFirst({
      where: { id, merchantId: req.merchantId },
      include: { customer: true, merchant: true },
    });

    // SCRUM-126: precondición real (nunca se intentó el envío) — ok:false explícito,
    // antes iba bare {error} sin `ok` (inconsistente con el resto de los 9 endpoints).
    if (!invoice) return res.status(404).json({ ok: false, error: 'not_found' });
    if (invoice.status === 'paid') return res.status(409).json({ ok: false, error: 'invoice_already_paid' });
    // SCRUM-2190: una anulada no se debe; pedir su pago por WhatsApp es pedir un dinero que no toca.
    if (!puedeCobrarPorPasarela(invoice)) return res.status(409).json({ ok: false, error: 'invoice_annulled' });
    // SCRUM-2190c: rectificada por el importe entero, tampoco se debe.
    if ((await rectificadasSinCobrar([req.merchantId], id)).length) return res.status(409).json({ ok: false, error: 'invoice_rectified' });

    const phone = canalDeWhatsApp(invoice.customer);
    if (!phone) return res.status(400).json({ ok: false, error: 'customer_missing_phone' });

    const customerName = invoice.customer?.name || 'Cliente';
    const merchantName = nombreQueFirma(invoice.merchant, 'tu proveedor'); // SCRUM-2049: el mismo que en el primer envío
    // SCRUM-931: la forma de la casa, UNA vez, para la plantilla y para el texto libre de abajo.
    const importe      = formatMoneyEs(invoice.total, invoice.currency);
    const chargeId     = invoice.chargeId;
    // SCRUM-85: token OPACO — NUNCA el chargeId en la URL pública (el botón real de
    // payment_request_es apunta a /pay/invoice/{{1}}, ver WHATSAPP_TEMPLATES.md §2).
    const payToken     = chargeId ? await ensureChargeReceiptToken(chargeId, prisma) : null;
    const payUrl       = payToken ? `${BASE_URL}/pay/invoice/${payToken}` : null;

    let sent = false;
    // SCRUM-126: antes `sent:false` viajaba SIN explicar por qué — el único de los 9
    // endpoints que no decía nada del motivo. failReason lo captura para el cuerpo final.
    let failReason: SendFailureReason = 'whatsapp_send_failed';

    let via: 'window' | 'template' | 'text' = payUrl ? 'template' : 'text';
    if (payUrl) {
      // SCRUM-1726 (D3, firmada en SCRUM-1656 c.21724): la ventana de 24 h PRIMERO, como el
      // automático (`invoiceReminder.service.ts`). Abierta → botón «Pagar ahora»; cerrada (o si el
      // botón falla) → la plantilla `payment_request_es` de siempre, con sus mismos parámetros.
      // Regla 28: no cambia ni cuándo se manda (al pulsar) ni a quién (`phone`, el mismo).
      // 🔴 El texto del botón es el del automático (firmado en SCRUM-1436), byte a byte: lo ata
      // `tests/scrum1726-tanda-firmada-j1.test.mjs` por AST. El manual no tiene «día 14», así que
      // su urgencia va vacía, que es lo que el automático pone el día 7.
      const pagoDe   = isReceiptNumber(invoice.number) ? 'del justificante' : 'de la factura';
      const urgency  = '';
      const result = await sendWhatsAppWindowFirst({
        to: phone,
        merchantId: invoice.merchantId, // J3: respeta waOptOut
        customerId: invoice.customerId,
        windowText:
          `Hola ${customerName} 👋\n` +
          `Te recordamos que tienes pendiente el pago ${pagoDe} ${appendStageLabel(invoice.number, invoice.stageLabel)} ` +
          `por ${importe} de parte de ${merchantName}.${urgency}\n` +
          `Paga de forma segura desde aquí 👇\n` +
          `${payUrl}\n` +
          `Si ya lo has pagado, ignora este mensaje. ¡Gracias!`,
        windowCta: {
          bodyText:
            `Hola ${customerName} 👋\n` +
            `Te recordamos el pago pendiente ${pagoDe} ${appendStageLabel(invoice.number, invoice.stageLabel)} por *${importe}* de parte de *${merchantName}*.${urgency}\n` +
            `Si ya lo has pagado, ignora este mensaje. ¡Gracias!`,
          buttonText: 'Pagar ahora',
          url: payUrl,
        },
        template: buildPaymentRequest({
          customerName,
          businessName: merchantName,
          invoiceNumber: invoice.number,
          amount: Number(invoice.total), // SCRUM-931: en bruto; la forma la da el builder
          currency: invoice.currency,
          urlToken: payToken as string,
        }),
        // SCRUM-1509k (fundador, SCRUM-1509 c.20569: «Pasar el cliente»): sin el cliente, el tope
        // por cliente y día no se le preguntaba a este botón (uno de los cuatro de SCRUM-1509d).
        log: { customerId: invoice.customerId, relatedType: 'invoice', relatedId: id },
      });
      sent = result.ok;
      if (result.via === 'window') via = 'window';
      if (!result.ok) {
        console.error('[send-reminder] WA template error:', result.error);
        if ((result as any)?.reason && (result as any).reason in SEND_FAILURE_MESSAGES) failReason = (result as any).reason;
      }
    } else {
      // SCRUM-116: antes ponía `sent = true` SIN mirar el retorno, así que ni el `sent:false`
      // del cuerpo llegaba a aparecer: el backend afirmaba haber enviado.
      const result = await sendWhatsAppText({
        to: phone,
        merchantId: invoice.merchantId, // V0-2: demo solo a DEMO_SAFE_NUMBERS
        text: `Hola ${customerName} 👋, te recordamos que tienes pendiente el pago ${isReceiptNumber(invoice.number) ? 'del justificante' : 'de la factura'} *${invoice.number}* por *${importe}* de parte de *${merchantName}*.\n\n¡Gracias!`,
        // SCRUM-115: si falla, que la fila de WA-0b quede enlazada a ESTA factura/cliente.
        log: { customerId: invoice.customerId, relatedType: 'invoice', relatedId: id },
      });
      sent = !!result?.ok;
      if (!sent) {
        console.error('[send-reminder] WA texto NO entregado:', (result as any)?.error || (result as any)?.reason);
        if ((result as any)?.reason && (result as any).reason in SEND_FAILURE_MESSAGES) failReason = (result as any).reason;
      }
    }

    // SCRUM-116: la fecha se marca SOLO si el envío salió. Antes se escribía siempre, y como
    // el cron filtra por `reminderXSentAt: null`, un fallo sacaba la factura de su `where`
    // PARA SIEMPRE: nadie volvía a reclamarla. El registro decía «recordado» y el usuario leía
    // «✓ enviado». Ahora, si falla, la factura sigue viva para la pasada de mañana.
    if (sent) {
      const updateData: any = {};
      if (!invoice.reminder7SentAt)  updateData.reminder7SentAt  = new Date();
      else if (!invoice.reminder14SentAt) updateData.reminder14SentAt = new Date();

      if (Object.keys(updateData).length > 0) {
        await prisma.invoice.update({ where: { id }, data: updateData });
      }
    }

    const extra = { via, phone };
    return res.json(sent ? sendSuccessBody(extra) : falloDeEnvioDeFactura(failReason, extra));
  } catch (err) {
    console.error('[POST /admin/invoices/:id/send-reminder]', err);
    return res.status(500).json({ ok: false, error: 'internal_error' });
  }
});

/**
 * SCRUM-153 · MOTIVOS DE ANULACIÓN — lista CERRADA, y no es burocracia.
 *
 * El registro oficial de la AEAT no lleva motivo (comprobado contra el XSD: `RegistroAnulacion`
 * no tiene dónde ponerlo), así que esto es INTERNO. Cerrada y no texto libre por tres razones:
 * RGPD —un campo libre en zona fiscal invita a escribir datos personales que no hay obligación
 * de recoger—, porque así se puede CONTAR (un 60 % de «duplicada» es un bug de producto, no un
 * hábito del usuario), y porque hace verificable la regla de abajo.
 *
 * ⚠️ ANULAR ≠ RECTIFICAR, y esto ACOTA la ruta: se anula lo que NUNCA DEBIÓ EXISTIR (duplicado,
 * prueba, error de subida). Si la operación SÍ existió y el importe está mal, eso es una R1
 * (`/rectify`, justo debajo). Los motivos son todos de «no hubo operación» a propósito: son lo
 * que hace cumplible esa regla en vez de dejarla en un comentario.
 */
const MOTIVOS_ANULACION = ['duplicada', 'error_sin_operacion', 'datos_cliente', 'prueba'] as const;

/**
 * El 409 de «no está pendiente», en UN sitio porque lo dan DOS puntos de `/:id/annul`: la guarda de
 * entrada y la escritura que pierde la carrera (SCRUM-1303). Es el mismo hecho y el mismo texto ya
 * firmado; no es texto nuevo.
 */
/** SCRUM-2195 · se rectificó por el importe entero mientras se anulaba: deshace la transacción de la anulación. */
class RectificadaMientrasSeAnulaba extends Error {}

const NO_SE_ANULA_SI_NO_ESTA_PENDIENTE = {
  error: 'invoice_not_pending',
  message: 'Solo se anula una factura pendiente. Si ya se cobró, hay que rectificarla (R1), no anularla.',
};

/**
 * POST /admin/invoices/:id/annul — SCRUM-153 · ANULAR una factura emitida.
 *
 * La maquinaria fiscal existía desde SCRUM-145 (`applyVeriFactuAnulacion`, huella encadenada,
 * columnas ya en staging y prod): lo que faltaba era el disparador. La Parte L declaraba
 * `pending → annulled` y no había nadie que la ejecutara.
 *
 * TRES COSAS QUE NO SON OBVIAS Y SON EL TICKET ENTERO:
 *
 * 1. NO BORRA NADA. La factura sigue existiendo, anulada, con su registro de alta intacto y su
 *    anulación encadenada detrás (regla 29). Su número NO se reutiliza: el hueco en la serie es
 *    correcto, no un fallo que haya que «arreglar» renumerando.
 *
 * 2. LIBERA los albaranes — cambio de criterio de P10 (expediente fiscal, 27-jul-2026). Una
 *    factura anulada no cobró nada, así que ese trabajo SIGUE SIN FACTURAR y su plazo del
 *    art. 13.2 sigue corriendo. Dejarlo ligado significaría que el pro no puede volver a
 *    facturarlo nunca: no es un apunte contable, es dinero real que no se cobra.
 *
 * 3. EL LIBRO DE SCRUM-170 SE ENTERA. Lo facturado de cada línea es la suma de las filas de
 *    facturas no anuladas, así que hay que decirle CUÁL deja de contar. Es el único punto del
 *    flujo donde una anulación puede perder dinero en silencio: sin esto el albarán quedaría
 *    «facturado» por cantidades anuladas y ese trabajo no volvería a aparecer en la bandeja.
 */
router.post('/:id/annul', requireRole('admin'), async (req, res) => {
  try {
    const id = Number(req.params.id);
    if (!cabeEnColumnaInt(id)) return res.status(400).json({ error: 'invalid_id' });

    const motivo = String(req.body?.motivo || '');
    if (!(MOTIVOS_ANULACION as readonly string[]).includes(motivo)) {
      return res.status(400).json({
        error: 'motivo_invalido',
        message: 'Elige por qué se anula: duplicada, emitida por error, datos del cliente equivocados o prueba.',
        motivos: MOTIVOS_ANULACION,
      });
    }

    // SCRUM-207: `include: { merchant: … }` es ADITIVO — solo para congelar los flags
    // fiscales del momento en el registro. No cambia ninguna condición de este flujo.
    const invoice = await prisma.invoice.findFirst({
      where: { id, merchantId: req.merchantId },
      include: { merchant: { select: { id: true, country: true, flags: true } } },
    });
    if (!invoice) return res.status(404).json({ error: 'not_found' });

    // Idempotente: volver a anular lo ya anulado no es error del usuario, y sobre todo NO repite
    // el sellado — una segunda huella de anulación en la cadena sería un registro falso.
    if (invoice.status === 'annulled') {
      return res.json({ ok: true, status: 'annulled', yaEstaba: true });
    }
    // Una factura COBRADA no se anula: el dinero entró, la operación existió. Eso es devolución
    // + R1 (y ninguno de los motivos de arriba podría ser cierto).
    if (invoice.status !== 'pending') {
      return res.status(409).json(NO_SE_ANULA_SI_NO_ESTA_PENDIENTE);
    }
    // V0-0: un justificante J- no está en la cadena fiscal; no hay anulación que registrar.
    if (isReceiptNumber(invoice.number)) {
      return res.status(409).json({
        error: 'receipt_not_annullable',
        message: 'Este documento es un justificante, no una factura fiscal: no entra en la cadena VeriFactu.',
      });
    }

    // SCRUM-2195 (c.24903) · ya rectificada por el importe entero: anularla sería corregir lo mismo dos veces.
    if ((await rectificadasSinCobrar([req.merchantId!], id)).length) {
      return res.status(409).json(yaNoSeCobra('invoice_rectified'));
    }

    const merchant = await prisma.merchant.findUnique({
      where: { id: req.merchantId }, select: { taxId: true, country: true },
    });

    // ── SELLADO + ESTADO + LIBERACIÓN, en UNA transacción (SCRUM-1314b) ─────────────────────
    //
    // 🔴 SCRUM-1303 · `pending` VA DENTRO DEL `where`. La guarda de arriba miró el estado antes, y
    // el sellado tarda: si en ese hueco entra un cobro, la factura ya está `paid` al escribir. Prisma
    // no encuentra la fila (P2025), la transacción entera se deshace —no se liberan albaranes ni se
    // toca el libro— y se contesta el mismo 409 de la guarda de entrada.
    //
    // 🔴 SCRUM-1314b (GO del fundador, SCRUM-1314 c.20754) · Y EL SELLADO VA EN ESA MISMA ESCRITURA.
    // Antes `applyVeriFactuAnulacion` sellaba primero y en su propia transacción, así que al perder
    // la carrera la factura quedaba `paid` CON `vfAnulHash` (P1-1303): un eslabón de anulación sobre
    // una factura cobrada, que la siguiente alta encadenaba. Ahora la huella y `annulled` son la misma
    // `update` condicionada, dentro del cerrojo del sellado: van juntas o no va ninguna. Y una factura
    // que ya tiene `vfAnulHash` no se vuelve a sellar (P2): se conserva su huella.
    //
    // Sigue FUERA de toda `$transaction` de la ruta (SCRUM-173/177): trae su propio cerrojo por
    // merchant y llamarla dentro de otra lanza a propósito; la liberación entra en la suya.
    const sellada = merchant?.country === 'ES' && !!merchant?.taxId;
    // SCRUM-2195 · también sus partes y sus gastos, y lo soltado queda escrito AQUÍ DENTRO: si la fila de
    // auditoría no se puede escribir, la transacción se deshace y no se anula nada.
    const liberar = async (tx: Prisma.TransactionClient) => {
      // La misma pregunta de arriba, bajo el cerrojo que toma quien rectifica: si a la vez se emitió su R1
      // entera, se deshace todo y no se anula ni se sella.
      await tomarCerrojoDeSerie(tx, req.merchantId!);
      const r1 = await tx.invoice.findFirst({
        where: { merchantId: req.merchantId, rectifiesId: invoice.id, type: 'R1', status: 'paid' }, select: { rectifiesId: true, total: true },
      });
      if (r1?.rectifiesId === invoice.id && esPorElImporteEntero(invoice, r1)) throw new RectificadaMientrasSeAnulaba();
      const soltado = await soltarLoFacturado(tx, req.merchantId!, invoice.id);
      const cuantos = {
        albaranes: soltado.albaranes.length, lineasLibro: soltado.lineasLibro.length,
        partes: soltado.partes.length, gastos: soltado.gastos.length,
      };
      // SCRUM-207 (D-3): antes esto y la rectificativa R1 compartían `anular_factura`, así que
      // por el campo `action` NO se distinguían dos hechos fiscales que no son el mismo (R10,
      // regla 29). Ahora cada uno tiene el suyo. Las filas viejas NO se tocan — reescribir un
      // registro de auditoría para «limpiarlo» es lo que este módulo existe para impedir; la
      // regla de unión para consultarlas vive en `auditoriaFiscal.query.ts`.
      await recordAuditOrThrow({
        merchantId: req.merchantId!, teamMemberId: req.teamMemberId ?? null,
        action: 'factura_anulada', entityType: 'invoice', entityId: invoice.id,
        meta: sobreFiscal({
          actor: actorDeRequest(req),
          flagsFiscales: flagsFiscalesDe(invoice.merchant ?? null),
          payload: { numero: invoice.number, motivo, estabaSellada: sellada, ...cuantos, soltado },
        }),
        ip: requestIp(req),
      }, tx);
      return cuantos;
    };

    let liberados;
    try {
      if (sellada) {
        // SCRUM-205: punto único de sellado.
        liberados = await sellarAnulacionTrasEmision(invoice, merchant!.taxId!, prisma, { enLaMismaTransaccion: liberar });
      } else {
        liberados = await prisma.$transaction(async (tx) => {
          await tx.invoice.update({ where: { id: invoice.id, status: 'pending' }, data: { status: 'annulled' } });
          return liberar(tx);
        });
      }
    } catch (e: any) {
      if (e instanceof RectificadaMientrasSeAnulaba) return res.status(409).json(yaNoSeCobra('invoice_rectified'));
      if (esFilaQueNoCasa(e)) {
        console.error(`[annul] SCRUM-1303 ${invoice.number} dejó de estar pendiente durante la anulación: no se anula ni se sella`);
        return res.status(409).json(NO_SE_ANULA_SI_NO_ESTA_PENDIENTE);
      }
      if (!sellada) throw e;
      console.error(`[annul] sellado de anulación falló en ${invoice.number}:`, e?.message || e);
      return res.status(409).json({
        error: 'anulacion_no_sellada',
        message: 'No se pudo registrar la anulación en la cadena VeriFactu, así que no se ha anulado nada. Inténtalo de nuevo.',
      });
    }

    // SCRUM-2191c: ya anulada y fuera de su transacción, se cierran las páginas de Stripe abiertas. No se
    // espera (Stripe puede tardar) y nunca lanza: lo que falle va al log, y la factura sigue anulada.
    void cerrarPagosDeStripe(invoice);

    return res.json({
      ok: true,
      status: 'annulled',
      number: invoice.number,
      motivo,
      veriFactu: sellada,
      liberados,
      // El aviso viaja también en la respuesta: quien llame por API tiene que saberlo igual.
      message: `La factura ${invoice.number} queda anulada. Sigue existiendo con su registro, y su número no se reutiliza.`,
    });
  } catch (err: any) {
    console.error('[POST /admin/invoices/:id/annul]', err?.message || err);
    return res.status(500).json({ error: 'internal_error' });
  }
});

/**
 * SCRUM-308 · El texto del rechazo está SIN APROBAR (regla 30).
 *
 * Lo lee un profesional al que se le acaba de impedir emitir un documento fiscal, así que tiene
 * que decirle qué pasa sin explicarle una obligación que no le toca a esta pantalla explicar
 * (regla 26: la pregunta de VeriFactu se responde SOLO con el guion H2). El código del error sí
 * va NOMBRADO y en claro — eso es diagnóstico, no microcopy.
 *
 * PROCEDENCIA del bloqueo: `docs/master/SCRUM-308.md`, sección «Microcopy».
 */
const MICROCOPY_PENDIENTE_308 = '[PENDIENTE microcopy oficial]';

/**
 * POST /admin/invoices/:id/rectify
 * Emite una FACTURA RECTIFICATIVA (tipo R1, RD 1619/2012) de la factura dada:
 * mismas líneas con importes en NEGATIVO, serie propia (2026-CF-R-001) y
 * referencia a la original. La rectificativa nace 'paid' (no es cobrable: no
 * debe recibir recordatorios y su total negativo resta en el P&L al emitirse).
 */
router.post('/:id/rectify', requireRole('admin'), async (req, res) => {
  try {
    const id = Number(req.params.id);
    if (!cabeEnColumnaInt(id)) return res.status(400).json({ error: 'invalid_id' });

    const original = await prisma.invoice.findFirst({
      where: { id, merchantId: req.merchantId },
      include: { merchant: true },
    });
    if (!original) return res.status(404).json({ error: 'not_found' });
    if (original.type === 'R1') {
      return res.status(409).json({ error: 'cannot_rectify_rectification' });
    }

    // SCRUM-308 · NO SE RECTIFICA UNA FACTURA ANULADA. Una rectificativa corrige una operación
    // que existe; sobre algo ya declarado sin efecto es un documento que no debería existir — y
    // con la regla 29 delante, si se emite se queda.
    //
    // ⚠️ Es una PUERTA que se pregunta ANTES de emitir, igual que los otros tres rechazos de esta
    // ruta. NO cambia cómo se emite la rectificativa: ni numeración, ni sellado, ni líneas, ni el
    // orden de la transacción (regla 38).
    //
    // ⚠️ Y es LISTA BLANCA: `puedeRectificarse` solo deja pasar los estados explícitamente
    // permitidos. Un `status` nulo, ilegible o NUEVO se bloquea — equivocarse hacia lo permisivo
    // aquí emite un documento fiscal que no se deshace.
    const veredicto = puedeRectificarse(original.status);
    if (!veredicto.ok) {
      return res.status(409).json({ error: veredicto.error, message: MICROCOPY_PENDIENTE_308 });
    }

    const existing = await prisma.invoice.findFirst({
      where: { merchantId: req.merchantId, rectifiesId: id },
      select: { id: true, number: true },
    });
    if (existing) {
      return res.status(409).json({ error: 'already_rectified', rectification: existing });
    }

    // Líneas en negativo; si la original no tiene líneas, una única línea por el total
    const origLines = Array.isArray(original.lines) ? (original.lines as any[]) : [];
    const negLines = origLines.length > 0
      ? origLines.map((l: any) => ({ ...l, price: -(Number(l.price) || 0) }))
      : [{ concept: `Rectificación de la factura ${original.number}`, qty: 1, price: -Number(original.total), tax: 0 }];

    // V0-0: los justificantes no se rectifican (no son facturas) y un merchant ES
    // sin INVOICING_ES_ENABLED no puede emitir R1 (allocate lanzaría invoicing_es_disabled).
    if (isReceiptNumber(original.number)) {
      return res.status(409).json({ error: 'cannot_rectify_receipt' });
    }

    // SCRUM-1713 (c.21583, punto 2): con el flag puesto y el SII en «Sí» o «No consta», el embudo
    // rechaza la R1 con `sii_*` y el `catch` de abajo lo convertía en un 500 mudo. Se pregunta a la
    // MISMA función que usa el embudo, antes de pedir número, y se contesta su código. El embudo
    // sigue siendo la puerta que manda: esto sólo pone nombre al rechazo.
    const motivoSii = motivoSiiSinEmision(original.merchant);
    if (motivoSii) {
      return res.status(409).json({ error: motivoSii });
    }

    // SCRUM-246 · ANTES de pedir número, igual que el resto. Aquí las líneas van NEGADAS
    // (es una rectificativa), y por eso la regla mira que el importe sea distinto de cero y no
    // que sea positivo: una R1 mueve dinero en la otra dirección, pero lo mueve.
    exigirLineasFacturables(negLines);

    // SCRUM-1763 (GO del fundador, c.22062) · el total de la R1 sale de SU PROPIO desglose, como
    // el de la F1 desde SCRUM-624: su XML lleva `ImporteTotal` = este total y `Desglose`/`CuotaTotal`
    // = `calcVatBreakdown` de estas mismas líneas, así que cuadran por construcción. Con
    // `−original.total` no cuadraban: 12,50 al 21 % guarda 15,13 y su R1 desglosa −15,12.
    // El redondeo de las cuotas negativas NO se decide aquí (SCRUM-1264, fila 11).
    const bdRect = calcVatBreakdown(negLines);
    const totalRect = (bdRect.base + bdRect.cuota).toFixed(2);

    // SCRUM-729 · la R1 HEREDA el destinatario de la factura que rectifica. Fuera de la
    // transacción, como todos: sólo viaja a la base si la original es anterior al escritor.
    const clienteCongelado = await congelarParaRectificativa(prisma, original);
    // SCRUM-665 · el EMISOR se congela con la ficha de HOY («congelar al emitir»), NO con la
    // heredada de la original: `original.merchant` es la relación en vivo, no una columna
    // congelada del documento que se rectifica.
    //
    // 🔴 PENDIENTE, marcado a propósito y sin resolver por omisión (comentario 16468 de Jira
    // SCRUM-665, instrucción explícita de Javier): si una R1 debería en cambio HEREDAR el emisor
    // de la factura ORIGINAL —como sí hace el cliente, arriba— es una pregunta que Javier ha
    // llevado al asesor. Hasta que responda, esta rectificativa usa el mismo criterio que las
    // otras siete bocas (la ficha de hoy) y NO el de `congelarParaRectificativa`.
    //
    // Mismo criterio que esta misma ruta más abajo con `original.merchant` (sellado y auditoría):
    // no se gatea aparte con un 404 nuevo — un `merchantId` sin fila sería una FK rota, y esta
    // ruta ya asume que no lo está.
    const emisorCongelado = congelarEmisorDesdeFicha(original.merchant!);

    const emision = await prisma.$transaction(async (tx) => {
      // SCRUM-2195 · las dos preguntas de arriba otra vez, bajo el cerrojo de serie y ANTES de pedir número:
      // la factura se rectifica una sola vez, y lo que se suelta abajo depende de
      // cómo está la original AHORA, no de cómo estaba al entrar.
      await tomarCerrojoDeSerie(tx, req.merchantId!);
      const yaRectificada = await tx.invoice.findFirst({
        where: { merchantId: req.merchantId, rectifiesId: id }, select: { id: true, number: true, rectifiesId: true },
      });
      if (yaRectificada?.rectifiesId === id) return { yaRectificada: { id: yaRectificada.id, number: yaRectificada.number } };
      const ahora = await tx.invoice.findFirst({ where: { id, merchantId: req.merchantId }, select: { status: true } });
      const sigue = puedeRectificarse(ahora?.status);
      if (!sigue.ok) return { noSePuede: sigue.error };

      const number = await allocateInvoiceNumber(tx, req.merchantId, {
        rectifying: true, camino: 'C5', actor: actorDeRequest(req),
      });
      const rect = await crearFacturaEmitida(tx, clienteCongelado, emisorCongelado, {
        merchantId: original.merchantId,
        customerId: original.customerId,
        quoteId: original.quoteId,
        number,
        total: totalRect,
        currency: original.currency,
        lines: negLines,
        type: 'R1',
        rectifiesId: original.id,
        status: 'paid',
        paidAt: new Date(),
        pdfUrl: 'PENDING_PDF',
        qrData: 'PENDING_QR',
        registerId: null,
      });
      // SCRUM-2195 · rectificada por el total, estuviera o no cobrada (c.24903): lo que llevaba vuelve a estar
      // sin facturar. Una rectificación parcial no suelta nada. El cobro apuntado se queda en la vieja.
      const soltado = esPorElImporteEntero(original, { total: totalRect })
        ? await soltarLoFacturado(tx, req.merchantId!, original.id)
        : null;
      // A11.1 (S2) · SCRUM-207 (D-3): `factura_rectificada`, ya no `anular_factura`.
      // Rectificar NO es anular: la original sigue existiendo con su huella (regla 29).
      // SCRUM-2195 · dentro de la transacción: sin constancia de lo soltado, no se rectifica.
      await recordAuditOrThrow({
        merchantId: req.merchantId, teamMemberId: req.teamMemberId ?? null,
        action: 'factura_rectificada', entityType: 'invoice', entityId: original.id,
        meta: sobreFiscal({
          actor: actorDeRequest(req),
          flagsFiscales: flagsFiscalesDe(original.merchant ?? null),
          payload: {
            numeroOriginal: original.number,
            numeroRectificativa: rect.number,
            rectificationId: rect.id,
            // `TipoRectificativa` (S sustitución vs I diferencias) NO se registra porque el
            // generador aún NO lo emite y elegirlo es una calificación FISCAL, no de
            // implementación (SEMAFORO_CALIBRACION §8.4, pendiente del asesor). Inventarlo
            // aquí sería poner en un registro de auditoría un dato que nadie ha decidido.
            estabaSellada: !!original.vfHash,
            ...(soltado ? { soltado } : {}),
          },
        }),
        ip: requestIp(req),
      }, tx as any);
      return { rect };
    });
    if (emision.yaRectificada) {
      return res.status(409).json({ error: 'already_rectified', rectification: emision.yaRectificada });
    }
    if (!emision.rect) {
      return res.status(409).json({ error: emision.noSePuede, message: MICROCOPY_PENDIENTE_308 });
    }
    const { rect } = emision;

    // VeriFactu (tipoFactura R1) para merchants españoles con NIF
    // SCRUM-205: punto único de sellado, después del commit que consumió el número de la R1.
    const vfApplied =
      (await sellarTrasEmision(rect, original.merchant ?? {}, prisma)).estado === SELLADO_HECHO;

    recordCustomerEvent({
      merchantId: original.merchantId,
      customerId: original.customerId,
      type: 'invoice_rectified',
      title: `Factura ${original.number} rectificada (${rect.number})`,
      meta: { invoiceId: original.id, rectificationId: rect.id },
    });
    // SCRUM-2195e (c.24937) · rectificada una cobrada, su trabajo deja de contar ese dinero. Ya emitida y sellada, y sin
    // esperarlo: si falla, la rectificativa vale igual.
    recalcJobCobradoForInvoice(rect.id).catch((e) => console.error('[rectify] SCRUM-2195e recalc totalCobrado:', e?.message || 'error desconocido'));

    return res.status(201).json({
      ok: true,
      id: rect.id,
      number: rect.number,
      total: rect.total.toString(),
      currency: rect.currency,
      rectifies: { id: original.id, number: original.number },
      veriFactu: vfApplied,
    });
  } catch (err) {
    // SCRUM-264 · la QUINTA ruta del portón de SCRUM-246, que se quedó fuera del recuento de
    // SCRUM-263. Sin esta traducción, rectificar una factura sin importe daba «API 500:
    // internal_error»: un error mudo justo cuando el profesional está intentando corregir algo,
    // y con el arreglo en su mano sin saberlo. Los dos símbolos ya estaban importados aquí.
    if (esErrorSinLineas(err)) {
      return res.status(409).json({ error: ERROR_SIN_LINEAS, message: COPY_ADMIN_SIN_LINEAS });
    }
    console.error('[POST /admin/invoices/:id/rectify]', err);
    // SCRUM-728 · el cerrojo de serie no dio turno a tiempo. No es un fallo del servidor ni del
    // profesional: es cola. La transaccion se deshizo entera —ni documento, ni numero consumido—,
    // asi que repetir la misma accion unos segundos despues sale bien.
    if (esCerrojoSaturado(err)) return res.status(ESTADO_CERROJO_SATURADO).json(cuerpoCerrojoSaturado());
    return res.status(500).json({ error: 'internal_error' });
  }
});

// SCRUM-665e · AQUÍ ESTABA `POST /:id/regenerate-pdf`, y se retira por decisión del fundador
// (SCRUM-665 c.21182, punto 3). Reescribía el PDF de una factura EMITIDA con el código y la
// plantilla de hoy: con el PDF congelado al emitir (`ensureInvoicePdf`), regenerarlo sería
// fabricar otra copia y llamarla la expedida (regla 29; ROF 19.2 y 21.1, c.16647). Sin ruta, el
// router contesta 404 como a cualquier otra que no existe. Su botón en el panel se fue con ella.

/**
 * GET /admin/invoices/:id/pdf — abre el PDF de la factura.
 * P0-2: genera el PDF BAJO DEMANDA si la factura está en PENDING_PDF o si el
 * fichero no existe (el filesystem de Railway es efímero y se pierde al redeploy).
 * Así "Abrir PDF" siempre sirve un PDF real, sin enlazar nunca a 'PENDING_PDF'.
 */
router.get('/:id/pdf', requireRole('admin'), async (req, res) => { // SCRUM-1762am: el PDF lleva los precios
  // SCRUM-1404g · fuera del `try`: el `catch` necesita el número y el comercio de la factura para
  // saber si un pendiente de sellado es de los que entran en la cadena (`esErrorSinSellar`).
  let factura: { number: string; merchant: MerchantPorton | null } | null = null;
  try {
    const id = Number(req.params.id);
    if (!cabeEnColumnaInt(id)) return res.status(400).json({ error: 'invalid_id' });

    // Scope multi-tenant: 404 si no es del merchant.
    const owned = await prisma.invoice.findFirst({
      where: { id, merchantId: req.merchantId },
      select: { id: true, number: true, merchant: { select: { country: true, taxId: true } } },
    });
    if (!owned) return res.status(404).json({ error: 'not_found' });
    factura = owned;
    // SCRUM-1397 · y que sea de quien la pide, ANTES de generar nada: el PDF de una ajena no se
    // llega a producir.
    if (!(await puedeVerLaFactura(quienPide(req), id))) return res.status(404).json({ error: 'not_found' });

    // Genera el PDF bajo demanda si falta (helper compartido) y lo sirve.
    const { diskPath, number } = await ensureInvoicePdf(id, prisma);

    res.setHeader('Content-Type', 'application/pdf');
    res.setHeader('Content-Disposition', `inline; filename="${number}.pdf"`);
    res.setHeader('Cache-Control', 'no-store');
    return fs.createReadStream(diskPath).pipe(res);
  } catch (err) {
    console.error('[GET /admin/invoices/:id/pdf]', err);
    // SCRUM-206: no es un fallo de generación, y llamarlo así manda a quien depure al sitio
    // equivocado. La factura existe y NO está registrada: 409 con su código.
    if (esErrorSinSellar(err, factura?.number, factura?.merchant)) {
      return res.status(409).json({
        error: ERROR_SIN_SELLAR,
        // Microcopy OFICIAL: aprobado por el fundador el 30-jul-2026 (regla 30). Lo ve el
        // PROFESIONAL al pulsar «Abrir PDF» de una factura cuyo sellado falló.
        // Consta en: SCRUM-1502 comentario 18835.
        message: 'Esta factura todavía no está registrada. Se reintenta solo; si sigue así, avísanos.',
      });
    }
    return res.status(500).json({ error: 'pdf_generation_failed' });
  }
});

/**
 * PATCH /admin/invoices/:id/asignados — SCRUM-597 (DOC-07) · ASIGNAR USUARIOS AL DOCUMENTO
 *
 * Cuerpo: `{ assignedUserIds: number[] }`. Es la MISMA forma que ya manda el selector de los
 * trabajos (`cuerpoDeAsignacion` en `jobAsignados.js`), y se reutiliza a propósito: dos formas
 * distintas para la misma idea acaban divergiendo.
 *
 * 🔴 ASIGNAR NO ES UN PERMISO. Esta ruta escribe QUIÉN LLEVA el documento; no cambia quién puede
 * editarlo ni emitirlo, que lo siguen decidiendo el rol y `requireRole` en cada una de esas
 * rutas. Y tampoco abre la economía: un técnico asignado sigue sin ver coste ni margen, porque
 * eso lo decide `visibilidadEconomica.ts` por ROL y la asignación no entra en esa pregunta.
 *
 * 🔵 2-oct-2026 (SCRUM-1400) · ESA FRASE YA NO CUBRE **VER**. El fundador firmó el 1-oct-2026
 * (SCRUM-1390 c.17962, «1-Sí») que estar asignado a un documento cuenta para que un Técnico lo
 * VEA. Para EDITAR y EMITIR sigue siendo verdad tal cual, y esta ruta sigue sin decidir nada de
 * eso: sólo escribe la fila. La regla de quién ve vive en el máster, Parte S1 («autor o
 * asignado»), no en este comentario.
 *
 * 🔴 Y NO TOCA EL DOCUMENTO (regla 29). Escribe SOLO en la tabla puente. Asignar a una factura
 * emitida no puede cambiar su número, su total ni su PDF: no hay ninguna escritura que pudiera.
 *
 * `requireRole('admin')` por RUTA y no por campo: así entra sola en la red fail-closed de
 * SCRUM-55, que reconoce el marcador que deja `requireRole` y no sabría ver un `if` dentro del
 * handler. El criterio es el de S1 —el reparto del trabajo es del admin— y es el mismo que ya
 * aplica el selector de asignados de los trabajos.
 */
router.patch('/:id/asignados', requireRole('admin'), async (req, res) => {
  try {
    const id = Number(req.params.id);
    if (!cabeEnColumnaInt(id)) return res.status(400).json({ error: 'invalid_id' });

    // Tenancy ANTES de escribir (regla 2): el id es un entero consecutivo, así que sin esto se
    // asignarían documentos de otro merchant sabiendo contar.
    const documento = await prisma.invoice.findFirst({
      where: { id, merchantId: req.merchantId },
      select: { id: true },
    });
    if (!documento) return res.status(404).json({ error: 'not_found' });

    const ids = normalizarAsignados(req.body?.assignedUserIds);

    // Cada asignado, comprobado UNO A UNO y dentro del merchant. Comprobar solo el primero
    // dejaría colar los demás — y con varios asignados eso es la mayoría de la lista.
    for (const uid of ids) {
      const miembro = await prisma.teamMember.findFirst({
        where: { id: uid, merchantId: req.merchantId },
        select: { id: true },
      });
      if (!miembro) return res.status(400).json({ error: 'invalid_assignee' });
    }

    await prisma.$transaction(async (tx) => {
      await escribirAsignadosDeDocumento(tx as unknown as ClienteDeAsignacionDeDocumento, 'invoice', id, ids);
    });

    const asignados = await leerAsignadosDeDocumento(
      prisma as unknown as ClienteDeAsignacionDeDocumento, 'invoice', id,
    );
    return res.json({ ok: true, asignados });
  } catch (err) {
    console.error('[PATCH /admin/invoices/:id/asignados]', err);
    return res.status(500).json({ error: 'internal_error' });
  }
});

export default router;
