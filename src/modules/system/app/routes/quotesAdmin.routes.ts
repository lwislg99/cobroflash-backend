// src/modules/system/app/routes/quotesAdmin.routes.ts
import { cabeEnColumnaInt } from '../../../../core/validation/enteroDeColumna'; // SCRUM-1379
import { Router } from 'express';
import path from 'path'; // SCRUM-822 · `root` de `res.sendFile`
// SCRUM-1403 · qué presupuestos ve quien pregunta: la MISMA regla que las facturas (SCRUM-1397).
import { quienPideDe } from '../../../../core/documentos/accesoALaFactura';
import { facturaEnUnaFila } from '../../../../core/documentos/facturaParaElRol'; // SCRUM-1762as
import { wherePresupuestosVisibles, puedeVerElPresupuesto } from '../../../../core/documentos/accesoAlPresupuesto';
// SCRUM-597 (DOC-07 · P-DOC-3): el coste congelado en la línea es economía del negocio.
// Quién lo ve se PREGUNTA a la política, no se decide aquí.
import { veEconomiaDelNegocio, sinCosteEnDocumento, sinCosteEnDocumentos } from '../../../../core/visibilidadEconomica';
import {
  normalizarAsignados, escribirAsignadosDeDocumento, leerAsignadosDeDocumento,
  type ClienteDeAsignacionDeDocumento,
} from '../../../../core/documentos/asignacionDeDocumento'; // SCRUM-597 (DOC-07)

import {
  listQuotesAdmin,
  getQuoteDetailAdmin,
  acceptQuoteAdmin,
  rejectQuoteAdmin,
  setQuoteTags,
  crearRevisionDeQuote, // SCRUM-688
} from '../../quoteAdmin';

import { prisma } from '../../../../core/db/prisma';
import { leerVersion, esVersionSuperada, ERROR_VERSION_SUPERADA } from '../../../../core/db/escrituraConVersion'; // SCRUM-1285
import { formatMoneyEs } from '../../../../core/utils/utils'; // SCRUM-1288
import { getLocale } from '../../../../core/i18n/locales'; // SCRUM-647
import { actorDeRequest } from '../../audit.service'; // SCRUM-207: quién emite (C3/C4)
import { puedeArchivarse, ERROR_NO_ARCHIVABLE, COPY_NO_ARCHIVABLE } from '../../../quotes/domain/archivado'; // SCRUM-1273
import { resolveBillingPlan, distributeStageAmounts, motivoSinTramo, validarEdicionPlan } from '../../../quotes/domain/billingPlan'; // SCRUM-37
import { facturasQueValen, tramosDelPlan } from '../../../quotes/domain/facturasQueValen'; // SCRUM-2195
import { facturasDelPresupuesto, rectificadasEntre, tramoQueToca } from '../../../quotes/domain/facturasQueValen.repo';
import { exigirPlazosVigentes, exigirPlazoVisto, leerPlazoVisto, sonPlazosCambiados } from '../../../quotes/domain/plazosVigentes.repo'; // SCRUM-1986m · 2202f
import { sendQuoteWhatsAppToCustomer } from '../../../quotes/domain/sendQuote.service';
import { ensureQuoteDecisionToken } from '../../../quotes/domain/quoteToken.service'; // SCRUM-1653
import { entregarPorEnlace, metaDeEntrega, seEntregoPorEnlace } from '../../../quotes/domain/entregaPorEnlace'; // SCRUM-1297
import { suggestMaintenance } from '../../../maintenance/domain/maintenance.service';
import { isFlagEnabled } from '../../../../core/flags';
import { getDeliveryStatus } from '../../../messaging/domain/whatsappLog.service';
import { correoDelPresupuesto } from '../../../quotes/domain/correoDelPresupuesto'; // SCRUM-2155
import { whatsappDelPresupuestoSalio } from '../../../quotes/domain/whatsappDelPresupuesto'; // SCRUM-2155
import { recordCustomerEvent } from '../../customerEvents.service';
import { sendTechQuoteApprovedEmail } from '../../../messaging/domain/merchantNotifications';
// SCRUM-477: un aviso que no sale deja constancia -- y sin poder tumbar la operacion.
import { conConstancia } from '../../../messaging/domain/avisoConstancia';
import { ensureJobForQuote } from '../../../jobs/domain/job.service';
import { albaranOrigenDelPresupuesto, type AlbaranOrigen } from '../../../jobs/domain/albaranOrigenDelPresupuesto'; // SCRUM-984
import { applyVeriFactu } from '../../../invoicing/domain/verifactu.service';
import { getEmissionMode } from '../../../invoicing/domain/emission.service'; // SCRUM-1027
import { allocateInvoiceNumber } from '../../../invoicing/domain/invoiceNumber.service';
import { crearFacturaEmitida } from '../../../invoicing/domain/crearFacturaEmitida'; import { formasDePagoACongelar } from '../../../invoicing/domain/formasDePagoACongelar'; // SCRUM-729 · SCRUM-1805
import { congelarCliente } from '../../../invoicing/domain/clienteCongelado'; // SCRUM-729
import { congelarEmisorDesdeFicha } from '../../../invoicing/domain/emisorCongelado'; // SCRUM-665
// SCRUM-814 · el cerrojo de serie que YA EXISTE, tomado por el llamador para que el recuento de
// tramos y la reserva del número queden bajo la MISMA sección crítica. No es un cerrojo nuevo:
// es `pg_advisory_xact_lock(SERIE_LOCK_NS, merchantId)`, el de SCRUM-234/728, y esta función lo
// expone desde SCRUM-358 para exactamente este uso (comprobar ANTES de consumir número).
import { tomarCerrojoDeSerie } from '../../../jobs/domain/albaranIdempotencia';
import { stageLinesReconciled, grossOfLines, lineasParaFacturar, tieneDescuentoGlobalConVariosIva } from '../../../invoicing/domain/invoiceLines.service'; // SCRUM-141: el total se deriva de las líneas
import { ERROR_DESCUENTO_GLOBAL_VARIOS_IVA, COPY_FACTURAR_CON_DESCUENTO_GLOBAL_VARIOS_IVA } from '../../../quotes/domain/descuentoGlobalConVariosIva'; // SCRUM-887
import { requireRole } from '../../../../core/http/authMiddleware'; // SCRUM-55 (S1: emitir factura = admin)

import fetch from 'node-fetch';
import { sendSuccessBody, sendFailureBody } from '../../../../lib/sendOutcome'; // SCRUM-126
import { sellarTrasEmision, SELLADO_HECHO, SELLADO_PENDIENTE } from '../../../invoicing/domain/selladoEstado'; // SCRUM-205
import { exigirLineasFacturables, esErrorSinLineas, ERROR_SIN_LINEAS, COPY_ADMIN_SIN_LINEAS } from '../../../invoicing/domain/lineasFacturables'; // SCRUM-246
import { esErrorGastoYaFacturado, ERROR_GASTO_YA_FACTURADO } from '../../../expenses/domain/gastosYaFacturados'; // SCRUM-2018
import { exigirTiposDeIvaEmitibles } from '../../../../core/validation/tiposIvaEmitibles'; // SCRUM-771
// SCRUM-734 · el ÚNICO sitio donde se decide qué lleva el PDF del presupuesto.
import { paramsDePresupuestoParaPdf } from '../../../quotes/domain/presupuestoParaPdf';
import { fotosParaElPdf } from '../../../quotes/domain/fotosEnElPdf'; // SCRUM-1999
import { numeroQueImprimeElPapel } from '../../../quotes/domain/revision'; // SCRUM-1444
import { estaSustituido, rechazoDelEnvioSustituido } from '../../../quotes/domain/versionMasReciente'; // SCRUM-1444m
import { firmaTieneTrazo } from '../../../quotes/domain/firmaConTrazo';

// SCRUM-728 · la sección crítica de la serie saturada: se traduce a un aviso legible en vez
// de un `internal_error`. NO sube el timeout ni toca el cerrojo.
import { esCerrojoSaturado, cuerpoCerrojoSaturado, ESTADO_CERROJO_SATURADO } from '../../../invoicing/domain/cerrojoSaturado';
import { eliminarPresupuesto, ERROR_PRESUPUESTO_FACTURADO, ERROR_PRESUPUESTO_ACEPTADO, ERROR_PRESUPUESTO_CON_COBRO } from '../../../quotes/domain/borradoPresupuesto'; // SCRUM-1897

/**
 * SCRUM-1465 · lo que lee el profesional cuando el WhatsApp de SU presupuesto no sale. Firmado en
 * el comentario 18357; ficha en `docs/microcopy/2026-10-06-SCRUM-1465-envio-que-no-sale.md`.
 *
 * NO son las frases de `SEND_FAILURE_MESSAGES` (SCRUM-126) y es a propósito: ese diccionario lo
 * leen también la factura y el albarán, y lo que hay que hacer con un presupuesto que no ha
 * salido —mandar el enlace— no es lo que hay que hacer con ellos.
 *
 * NINGUNA nombra el documento. La palabra cambia de género con el país («el presupuesto», «la
 * cotización») y aquí no hace falta: «Hemos guardado tu …» lo dice la pantalla que acaba de
 * guardarlo, que es la única que lo sabe. Esta ruta sólo recibe un id.
 *
 * `noSeSabe` cubre TODA la rama sin motivo con nombre: Meta dijo que no, Meta no contestó a
 * tiempo, o no llegamos a mandarlo. Distinguirlas pediría leer la forma de lo que devuelve
 * `whatsapp.ts`. Y si no contestó, el mensaje puede haber salido: decir «no ha salido,
 * reinténtalo» se lo manda dos veces al cliente.
 * SCRUM-2202i: lo que corta la puerta de envíos ya no pasa por aquí; se sabe que no salió.
 */
const ENVIO_NO_SALIO = {
  noSeSabe: 'No sabemos si el WhatsApp ha salido. Pregúntale a tu cliente antes de volver a enviarlo.',
  topeDelNegocio: 'El WhatsApp no ha salido: has alcanzado el tope diario de mensajes. Vuelve a intentarlo mañana o envía el enlace por email.',
  baja: 'El WhatsApp no ha salido: este cliente pidió no recibir tus mensajes por WhatsApp. Envíale el enlace por email o SMS.',
  // Comentario 18371. El límite es de YaQu (`WA_CUSTOMER_DAILY_CAP`), y la frase lo dice. Va sin
  // la cifra: es una variable de entorno y la forma firmada con cifra no tiene literal completo.
  topePorCliente: 'El WhatsApp no ha salido: YaQu limita los mensajes diarios a un mismo cliente para no saturarlo. Vuelve a intentarlo mañana o envía el enlace por email.',
  // Comentario 18371, forma «si no se puede distinguir». El envío de correo contesta lo mismo si el
  // proveedor dice que no que si no contesta a tiempo, y en el segundo caso puede haber salido.
  emailNoSeSabe: 'No sabemos si el email ha salido. Pregúntale a tu cliente antes de volver a enviarlo.',
} as const;

/** El 409 de la emisión a mano, antes de empezar y bajo el cerrojo (SCRUM-2195). */
const YA_TIENE_FACTURA = { message: 'Este presupuesto ya tiene factura emitida.' };
const router = Router();

/**
 * GET /admin/quotes
 */
router.get('/', async (req, res) => {
  try {
    const search   = req.query.search   ? String(req.query.search)   : undefined;
    const status   = req.query.status   ? String(req.query.status)   : undefined;
    const dateFrom = req.query.dateFrom ? new Date(String(req.query.dateFrom)) : null;
    const dateTo   = req.query.dateTo   ? (() => { const d = new Date(String(req.query.dateTo)); d.setHours(23,59,59,999); return d; })() : null;
    // SCRUM-148: ?teamMemberId=<id> | 'owner' → presupuestos de ESE autor (detalle por
    // miembro del hub de Equipo). 'owner' es EXPLÍCITO a propósito: el propietario se guarda
    // con teamMemberId null, y un parámetro vacío o un 0 accidental no pueden significar "el
    // propietario" por descuido. Lo que no se entiende NO filtra (undefined) — devolver la
    // lista completa es el fallo seguro aquí: no filtrar no enseña nada que el llamante no
    // pudiera pedir sin el parámetro. ⚠️ «La lista completa» es la de QUIEN PREGUNTA: desde
    // SCRUM-1403 un Técnico ya no ve entera esta ruta, sólo lo suyo (el recorte de abajo).
    const raw = req.query.teamMemberId;
    let teamMemberId: number | null | undefined;
    if (raw === 'owner') teamMemberId = null;
    else if (raw !== undefined && cabeEnColumnaInt(Number(raw))) teamMemberId = Number(raw);

    // SCRUM-1403 · un Técnico lista SUS presupuestos (autor, asignado o Trabajo); el admin, todos.
    const recorte = await wherePresupuestosVisibles(quienPideDe(req));
    // SCRUM-1273 · por defecto fuera los archivados; `?archivados=1` devuelve sólo ésos.
    const archivados = req.query.archivados === '1';
    const quotes = await listQuotesAdmin(req.merchantId, search, status, dateFrom, dateTo, teamMemberId, recorte, archivados);
    return res.json(quotes);
  } catch (err) {
    console.error('[GET /admin/quotes]', err);
    return res.status(500).json({ error: 'internal_error' });
  }
});

/**
 * POST /admin/quotes/:id/accept
 */
router.post('/:id/accept', async (req, res) => {
  try {
    const id = Number(req.params.id);
    if (!cabeEnColumnaInt(id)) {
      return res.status(400).json({ error: 'invalid_id' });
    }

    const { channel, comment, paymentTerms, evidence } = req.body ?? {};
    // SCRUM-1555 · la misma puerta que la ficha: el ajeno contesta igual que el que no existe.
    if (!(await puedeVerElPresupuesto(quienPideDe(req), id))) {
      return res.status(404).json({ error: 'not_found' });
    }


    const updated = await acceptQuoteAdmin(id, {
      channel,
      comment,
      paymentTerms,
      evidence,
    }, req.merchantId); // A12.1: scoped

    // A13.1 (JOB-1): auto-creación del Trabajo al aceptar (idempotente)
    ensureJobForQuote(id).catch(() => {});

    return res.json({
      id: updated.id,
      status: updated.status,
      acceptedAt: updated.acceptedAt,
    });
  } catch (err: any) {
    console.error('[POST /admin/quotes/:id/accept]', err);
    if (err.message === 'quote_not_found') {
      return res.status(404).json({ error: 'not_found' });
    }
    if (err.message === 'quote_already_rejected') {
      return res.status(409).json({ error: 'already_rejected' });
    }
    return res.status(500).json({ error: 'internal_error' });
  }
});

/**
 * POST /admin/quotes/:id/reject
 */
router.post('/:id/reject', async (req, res) => {
  try {
    const id = Number(req.params.id);
    if (!cabeEnColumnaInt(id)) {
      return res.status(400).json({ error: 'invalid_id' });
    }

    const { channel, reason, comment, evidence } = req.body ?? {};
    // SCRUM-1555 · la misma puerta que la ficha: el ajeno contesta igual que el que no existe.
    if (!(await puedeVerElPresupuesto(quienPideDe(req), id))) {
      return res.status(404).json({ error: 'not_found' });
    }


    const updated = await rejectQuoteAdmin(id, {
      channel,
      reason,
      comment,
      evidence,
    }, req.merchantId); // A12.1: scoped

    return res.json({
      id: updated.id,
      status: updated.status,
      rejectedAt: updated.rejectedAt,
      rejectionReason: updated.rejectionReason,
    });
  } catch (err: any) {
    console.error('[POST /admin/quotes/:id/reject]', err);
    if (err.message === 'quote_not_found') {
      return res.status(404).json({ error: 'not_found' });
    }
    if (err.message === 'quote_already_accepted') {
      return res.status(409).json({ error: 'already_accepted' });
    }
    return res.status(500).json({ error: 'internal_error' });
  }
});

// SCRUM-1027 · mismo marcador que `albaranes.routes.ts:MICROCOPY_PENDIENTE_290` e
// `invoicesAdmin.routes.ts:MICROCOPY_PENDIENTE_308` — el TEXTO es lo que reconoce
// `sinMarcadorPendiente.ts`, no el nombre de la constante. Regla 30: lo firma el fundador.
const MICROCOPY_PENDIENTE_1027 = '[PENDIENTE microcopy oficial]';

/**
 * POST /admin/quotes/:id/invoice
 * SCRUM-55 (D2 del fundador): EMITE FACTURA → dinero. S1: "Facturas: emitir ❌ Técnico".
 * Estaba abierta mientras POST /admin/jobs/:id/consolidar-albaranes —que emite igual—
 * sí la citaba en un comentario. La regla estaba escrita al lado; faltaba aplicarla.
 * Si un flujo real de técnico la necesitara, se escala al admin; no se baja el permiso.
 */
router.post('/:id/invoice', requireRole('admin'), async (req, res) => {
  try {
    const quoteId = Number(req.params.id);
    if (!cabeEnColumnaInt(quoteId)) {
      return res.status(400).json({ error: 'invalid_quote_id' });
    }
    const visto = leerPlazoVisto({ tramo: req.body?.tramo, importe: req.body?.importe }); // SCRUM-2202f
    if (visto === undefined) return res.status(400).json({ error: 'invalid_tramo' });

    const quote = await prisma.quote.findFirst({
      where: { id: quoteId, merchantId: req.merchantId }, // A12.1: scoped (regla 2)
      include: {
        merchant: true,
        customer: true,
        Invoice: true,
      },
    });

    if (!quote) return res.status(404).json({ error: 'quote_not_found' });
    if (quote.status !== 'accepted') {
      return res.status(409).json({ error: 'quote_not_accepted' });
    }
    if (!quote.merchant || !quote.customer) {
      return res.status(500).json({ error: 'quote_missing_relations' });
    }
    // SCRUM-1027 · regla 24 (enmienda SCRUM-612c): con el interruptor en OFF, en España, no se
    // emite NINGÚN documento. Sin este gate, `allocateInvoiceNumber` seguiría rechazando el modo
    // `receipt` (punto único, SCRUM-1027), pero DESPUÉS de contar el tramo y abrir la
    // transacción — y el rechazo saldría como 500, no 409.
    if (getEmissionMode(quote.merchant) === 'receipt') {
      return res.status(409).json({ error: 'facturacion_no_disponible', message: MICROCOPY_PENDIENTE_1027 });
    }

    // SCRUM-2195 · solo ocupan tramo las que siguen valiendo (`facturasQueValen.ts`).
    const rectificadas = await rectificadasEntre(quote.merchantId, quote.Invoice);
    // SCRUM-27: plan efectivo (custom o preset); selección por conteo igual que antes.
    const plan = resolveBillingPlan(quote);
    const isCustomPlan = Array.isArray((quote as any).customBillingPlan) && (quote as any).customBillingPlan.length > 0;
    const merchant = quote.merchant;

    // SCRUM-141: las líneas del tramo PRIMERO, y el importe DERIVADO de ellas — el total de una
    // factura es consecuencia de sus líneas, no al revés. Antes el importe venía de
    // `distributeStageAmounts` y las líneas se escalaban aparte: dos redondeos independientes que
    // podían diferir 1 cént., y esa diferencia quedaba SELLADA en la huella VeriFactu
    // (`importeTotal` del total vs `cuotaTotal` de las líneas). Ver invoiceLines.service.ts.
    const quoteLines = lineasParaFacturar(quote); // SCRUM-887: el dto de línea, aplicado
    // SCRUM-887 · un C no factura (la pieza deja sus líneas a 0). Antes del portón, para decir POR QUÉ.
    if (tieneDescuentoGlobalConVariosIva(quote)) {
      return res.status(409).json({ error: ERROR_DESCUENTO_GLOBAL_VARIOS_IVA, message: COPY_FACTURAR_CON_DESCUENTO_GLOBAL_VARIOS_IVA });
    }

    // ── SCRUM-814 · EL TRAMO ES UNA FUNCIÓN DEL RECUENTO, no un valor decidido una vez ──────
    //
    // Antes esto eran tres constantes calculadas aquí arriba (`stage`, `scaledLines`,
    // `invoiceAmount`) a partir de `existingInvoices.length`, y 32 líneas más abajo se abría la
    // transacción SIN volver a contar. Envolver la creación en una transacción no protege una
    // decisión tomada ANTES de abrirla: la transacción garantiza que lo que se escribe se escribe
    // entero; no garantiza que lo que se decidió siga siendo cierto.
    //
    // MEDIDO (7-sep-2026, plan 50/50, dos peticiones con hora de salida común): las dos leían
    // CERO facturas, las dos elegían el tramo 0, y las dos emitían el «Anticipo» — 201 las dos,
    // con números distintos. El cerrojo de SCRUM-728 hacía su trabajo: serializa la SERIE, no la
    // DECISIÓN. Un candado que funciona perfectamente puede estar guardando una puerta que no es.
    //
    // Con plan 30/70 eso es dinero: dos «Anticipo» de 363 €, la tercera petición contesta 409
    // «Ya se han emitido todas», y quedan 484 € de un presupuesto de 1210 € que ya NO se pueden
    // facturar — con dos facturas emitidas que por la regla 29 no se editan ni se borran.
    //
    // Ahora el tramo se DERIVA del recuento, y el recuento se vuelve a hacer dentro del cerrojo.
    const tramoTrasEmitidas = (emitidas: number) => {
      const stage = plan[emitidas] ?? null;
      if (!stage) return null;
      const scaledLines = stageLinesReconciled(
        quoteLines, plan, stage.index, distributeStageAmounts(quote.total, plan)[stage.index],
      );
      return { stage, scaledLines, invoiceAmount: grossOfLines(scaledLines) };
    };

    const tramoPrevio = tramoTrasEmitidas(tramosDelPlan(quote, quote.Invoice, rectificadas).siguiente ?? plan.length);
    if (!tramoPrevio) {
      // SCRUM-151: CÓDIGO y motivo distintos — plan agotado vs. condiciones que nunca generan
      // tramos (MANUAL/SIN_CONDICIONES). Un solo código para dos causas obliga a leer el texto
      // para saber qué pasó, y el texto es lo único que no se debe parsear.
      return res.status(409).json(motivoSinTramo(plan));
    }

    // SCRUM-246 · ANTES de pedir número. Si no hay nada que cobrar, no se emite y la serie
    // ni se entera: comprobarlo DESPUÉS obligaría a modificar una factura ya numerada o a
    // deshacerla, y deshacer es lo que crea el hueco que hay que justificar ante Hacienda.
    exigirLineasFacturables(tramoPrevio.scaledLines);
    // SCRUM-771 · y que el tipo de IVA EXISTA. Mismo sitio y misma razón que la línea de
    // arriba: ANTES de pedir número, nunca después. Deriva de `invalidTipoIva`; aquí no
    // hay segunda lista de tipos. El emisor no lo comprueba, y no se toca (regla 38).
    exigirTiposDeIvaEmitibles(tramoPrevio.scaledLines);

    // SCRUM-729 · fuera de la transacción: el cerrojo se toma en la primera línea de dentro.
    const clienteCongelado = await congelarCliente(prisma, quote.merchantId, quote.customerId);
    // SCRUM-665 · idem para el emisor. `merchant` (= `quote.merchant`) ya viene completo: sin
    // viaje nuevo.
    const emisorCongelado = congelarEmisorDesdeFicha(merchant);

    const emision = await prisma.$transaction(async (tx) => {
      // ── SCRUM-814 · EL CERROJO PRIMERO, Y EL RECUENTO DENTRO ─────────────────────────────
      //
      // No es un cerrojo nuevo: es el MISMO `pg_advisory_xact_lock(SERIE_LOCK_NS, merchantId)`
      // que `allocateInvoiceNumber` toma unas líneas más abajo (SCRUM-234/728). Tomarlo dos
      // veces en la misma transacción es inocuo —es re-entrante y se libera al commit—, y
      // tomarlo AQUÍ es lo que mete el recuento dentro de la sección crítica.
      //
      // 🔴 Y VA ANTES DE PEDIR NÚMERO A PROPÓSITO, que es la mitad de la corrección. Contar
      // DESPUÉS también cerraría la carrera, pero para rechazar habría que deshacer un número
      // ya reservado, y deshacer es lo que crea el HUECO en la serie que hay que justificar
      // ante Hacienda. Contando antes no hay nada que deshacer: si se sale por el `return null`
      // de abajo, esta transacción no ha escrito ni una fila. Es la lección literal de
      // `albaranIdempotencia.ts` (SCRUM-358), de donde viene `tomarCerrojoDeSerie`.
      await tomarCerrojoDeSerie(tx, quote.merchantId);
      await exigirPlazosVigentes(tx, quote, plan); // SCRUM-1986m

      // El recuento de VERDAD, ya serializado. `quote.Invoice` se leyó fuera y pudo quedarse
      // viejo entre aquel `findFirst` y este punto; esto no puede.
      // SCRUM-2195 · y de ese recuento, el tramo que toca: con todas vivas es el propio recuento.
      const emitidas = await tramoQueToca(tx, quote, await tx.invoice.count({
        where: { quoteId: quote.id, merchantId: quote.merchantId }, // regla 2: scoped
      }), rectificadas);
      const tramo = tramoTrasEmitidas(emitidas);
      if (!tramo) return null; // el plan se agotó mientras esperábamos: 409 fuera, sin número consumido
      exigirPlazoVisto(visto, quote, plan, emitidas); // SCRUM-2202f

      // Las mismas dos puertas, sobre las líneas que de verdad se van a emitir. No son las de
      // arriba repetidas: si la carrera movió el tramo, éstas juzgan OTRAS líneas, y son las
      // únicas que ven las que acabarán en la factura.
      exigirLineasFacturables(tramo.scaledLines);
      exigirTiposDeIvaEmitibles(tramo.scaledLines);

      const invoiceNumber = await allocateInvoiceNumber(tx, quote.merchantId, {
        camino: 'C3', actor: actorDeRequest(req),
      });
      const creada = await crearFacturaEmitida(tx, clienteCongelado, emisorCongelado, {
        merchantId: quote.merchantId,
        customerId: quote.customerId,
        quoteId: quote.id,
        number: invoiceNumber,
        type: 'F1',
        total: tramo.invoiceAmount.toFixed(2),
        stageLabel: isCustomPlan ? tramo.stage.label : null, // SCRUM-27: etiqueta congelada (solo custom)
        docFooterText: quote.docFooterText ?? null, // SCRUM-1787l (c.22345 ②⑤): las Observaciones; la cabecera NO
        payMethods: formasDePagoACongelar({ presupuesto: quote, merchant: quote.merchant, importe: Number(tramo.invoiceAmount), moneda: quote.currency.toUpperCase() }) ?? undefined, // SCRUM-1805 (c.22404, c.22429)
        currency: quote.currency,
        lines: tramo.scaledLines.length > 0 ? tramo.scaledLines : undefined,
        pdfUrl: 'PENDING_PDF',
        qrData: 'PENDING_QR',
        registerId: null,
      });
      return { invoice: creada, stage: tramo.stage };
    });

    // SCRUM-814 · la carrera perdida NO es un error del profesional ni un 500: es exactamente el
    // mismo caso que el 409 de arriba —ya no queda tramo— visto un instante después. Mismo
    // código y mismo texto oficial (regla 30): no se ha redactado ninguna frase nueva.
    if (!emision) {
      return res.status(409).json(motivoSinTramo(plan));
    }
    const invoice = emision.invoice;
    const stage = emision.stage;

    // Aplicar VeriFactu para merchants españoles con NIF (V0-0: nunca a justificantes)
    // ── SCRUM-205 sobre SCRUM-206 · los DOS, y no es un compromiso: son cosas distintas ──
    //
    // De SCRUM-205: el sellado pasa por el punto único (`sellarTrasEmision`), no por una
    // llamada suelta a `applyVeriFactu`.
    // De SCRUM-206: si NO se sella, la respuesta lo dice. Antes esta ruta devolvía 201 con
    // `vfApplied: false` enterrado en el cuerpo — «la misma mentira que un PDF sin huella,
    // contada en otro formato». Tomar el lado de 205 a secas habría borrado ese arreglo
    // DENTRO de un merge, que es precisamente cómo se pierden las correcciones.
    //
    // `no_aplica` NO es un fallo: los justificantes J- y los merchants no-ES legítimamente
    // no entran en la cadena. Solo `pendiente_de_sellado` es el caso que hay que contar.
    const resultadoSellado = await sellarTrasEmision(invoice, merchant, prisma);
    const vfApplied = resultadoSellado.estado === SELLADO_HECHO;

    if (resultadoSellado.estado === SELLADO_PENDIENTE) {
      return res.status(409).json({
        ok: false,
        error: 'sellado_incompleto',
        // Microcopy OFICIAL: aprobado por el fundador el 30-jul-2026 (regla 30). «No la entregues
        // todavía» es lo que hace el aviso accionable: la factura existe y su número está
        // consumido, pero no debe salir de sus manos.
        // Consta en: SCRUM-1502 comentario 20514.
        message: 'La factura se creó pero no se pudo registrar. No la entregues todavía; se reintenta solo.',
        id: invoice.id,
        number: invoice.number,
      });
    }

    return res.status(201).json({
      id: invoice.id,
      number: invoice.number,
      total: invoice.total.toString(),
      currency: invoice.currency,
      createdAt: invoice.createdAt,
      percentage: stage.percentage,
      veriFactu: vfApplied,
    });
  } catch (err) {
    // SCRUM-1986m · el presupuesto ya no es el que se leyó. Sin `message`: la pantalla pone su frase de siempre.
    if (sonPlazosCambiados(err)) return res.status(409).json({ error: ERROR_VERSION_SUPERADA });
    console.error('[POST /admin/quotes/:id/invoice] error', err);
    // SCRUM-728 · el cerrojo de serie no dio turno a tiempo. No es un fallo del servidor ni del
    // profesional: es cola. La transaccion se deshizo entera —ni documento, ni numero consumido—,
    // asi que repetir la misma accion unos segundos despues sale bien.
    if (esCerrojoSaturado(err)) return res.status(ESTADO_CERROJO_SATURADO).json(cuerpoCerrojoSaturado());
    // SCRUM-246: no hay nada que cobrar. No se ha emitido NI consumido número, así que el
    // profesional arregla el presupuesto y vuelve — la serie sigue intacta.
    if (esErrorSinLineas(err)) {
      return res.status(409).json({ error: ERROR_SIN_LINEAS, message: COPY_ADMIN_SIN_LINEAS });
    }
    // SCRUM-2018 · una línea con un gasto ya facturado: tampoco se ha emitido ni consumido número.
    if (esErrorGastoYaFacturado(err)) {
      return res.status(409).json({ error: ERROR_GASTO_YA_FACTURADO, gastoIds: err.gastoIds });
    }
    return res.status(500).json({ error: 'internal_error' });
  }
});

/**
 * POST /admin/quotes/:id/invoice-manual — SCRUM-178 · LA VÍA DE EMISIÓN MANUAL.
 *
 * Un presupuesto con condiciones MANUAL/SIN_CONDICIONES no genera tramos (`getBillingPlan`
 * devuelve `[]` a propósito), y hasta hoy eso lo dejaba SIN NINGUNA vía de facturación dentro
 * del producto. Decisión del fundador (27-jul-2026): «MANUAL» significa *yo pacto CUÁNDO cobro
 * a mi manera*, no *yo facturo fuera de la app* — rechazar el plan de tramos no es rechazar la
 * facturación. Aquí se emite UN documento por el total.
 *
 * RUTA APARTE, y no un flag en la de tramos, por dos razones: el 409 de la otra sigue
 * significando exactamente lo que significaba (no se toca su contrato), y una emisión fiscal
 * pedida a mano queda EXPLÍCITA en el log y en la auditoría — nadie la dispara por defecto.
 *
 * MISMA MAQUINARIA FISCAL, sin un camino paralelo: el plan de un solo tramo al 100 % pasa por
 * `stageLinesReconciled` + `grossOfLines` igual que cualquier tramo (SCRUM-141: el importe es
 * CONSECUENCIA de las líneas, nunca al revés), y por el mismo `applyVeriFactu`. Duplicar la
 * lógica de líneas para «el caso fácil» es justo como nacen las cuotas mal selladas.
 */
/**
 * PATCH /admin/quotes/:id/billing-plan — SCRUM-37 (mec. 1) · REAJUSTAR LOS TRAMOS QUE QUEDAN.
 *
 * Las obras evolucionan: se amplían, se recortan, se pacta otra cosa a mitad. Hasta ahora el
 * plan de cobro se fijaba al crear el presupuesto y no había forma de tocar lo que faltaba.
 *
 * El candado vive en  (dominio puro, probado en sus dos caras): los tramos
 * ya facturados son intocables —están congelados en su  con su — y los que
 * quedan, incluido el siguiente, se editan libremente. El plan nuevo tiene que sumar 100 %
 * CONTANDO lo emitido, o el descuadre no aparecería hasta la última factura.
 *
 * Aquí no se emite nada: esto solo reordena lo que aún no existe como documento.
 */
// ── SCRUM-688 · CREAR UNA REVISIÓN DEL PRESUPUESTO ──────────────────────────────────────────
//
// El motor (`nuevaRevisionDe`) llevaba desde SCRUM-655 construido, probado y SIN LLAMADOR: el
// profesional podía VER las revisiones de un presupuesto y no podía CREAR ninguna. Medido antes
// de cablear: 0 rutas POST de revisión sobre las 93 de la app.
//
// 🔴 LO QUE ESTA RUTA NO HACE, y es la mitad del diseño: **no edita nada**. Crea una fila NUEVA.
// Un presupuesto FIRMADO sigue sin poder tocarse —`puedeEditarse` en la pantalla lo cierra— y
// esta ruta no es un rodeo a esa puerta: es la salida que faltaba. El cliente pidió cambios sobre
// algo que ya firmó; se le hace otra versión, y la que firmó se queda exactamente como estaba.
//
// 🔴 EL ROL LO PUSO EL GUARD, NO YO. La red de SCRUM-55 cazó esta ruta recién nacida sin declarar
// rol y dio rojo: es el default de S1 («ruta nueva = declara rol mínimo; default Admin-only»).
// Se elige `admin` y no `TECNICO_ALLOWED` por una razón medida, no por comodidad: crear una
// revisión **crea un presupuesto**, y `POST /admin/quotes` tampoco está en la lista del Operario.
// Lo que él sí tiene sobre un presupuesto —verlo, su PDF, notas, accept/reject y los envíos— se
// queda igual: esto no le quita nada, le cierra una puerta que hoy no existía.
router.post('/:id/revisiones', requireRole('admin'), async (req, res) => {
  try {
    const id = Number(req.params.id);
    if (!cabeEnColumnaInt(id)) return res.status(400).json({ error: 'invalid_quote_id' });

    const creada = await crearRevisionDeQuote(req.merchantId, id);
    return res.status(201).json({ ok: true, ...creada });
  } catch (err: any) {
    // Los motivos que el dominio distingue viajan tal cual: «no existe» y «no tiene número» son
    // cosas distintas y la pantalla las cuenta distinto.
    if (err?.name === 'RevisionNoCreable') {
      // SCRUM-887 · un C es un dato que no se puede guardar, no un conflicto de estado: 400.
      const status = err.motivo === 'quote_not_found' ? 404
        : err.motivo === ERROR_DESCUENTO_GLOBAL_VARIOS_IVA ? 400 : 409;
      return res.status(status).json({ error: err.motivo, message: err.message });
    }
    // `RevisionesAmbiguas` / `CensoDeRevisionesCiego`: el grupo no puede contestar cuál está
    // vigente. No se elige una por el profesional — se dice que no se sabe.
    //
    // SCRUM-1150 · UN CÓDIGO POR CAUSA, Y SIN `message`. Antes salía todo como un solo código con el
    // texto de la excepción dentro, y ese texto es el diagnóstico de un programador: la pantalla lo
    // pintaba tal cual. Ahora viaja el `motivo` que puso el sitio que lanzó (`quotes/domain/revision.ts`)
    // y el diagnóstico se queda en el log. Sin `motivo` no se contesta un 409 a ciegas: cae al 500.
    if ((err?.name === 'RevisionesAmbiguas' || err?.name === 'CensoDeRevisionesCiego')
      && typeof err.motivo === 'string') {
      console.error('[POST /admin/quotes/:id/revisiones]', err.motivo,
        `merchant=${req.merchantId} quote=${req.params.id}`, err.message);
      return res.status(409).json({ error: err.motivo });
    }
    console.error('[POST /admin/quotes/:id/revisiones]', err?.message || err);
    return res.status(500).json({ error: 'internal_error' });
  }
});

router.patch('/:id/billing-plan', requireRole('admin'), async (req, res) => {
  try {
    const id = Number(req.params.id);
    if (!cabeEnColumnaInt(id)) return res.status(400).json({ error: 'invalid_quote_id' });

    // SCRUM-1285 · la versión que leyó la pantalla (ver `core/db/escrituraConVersion.ts`).
    // Se EXIGE: sin ella no se escribe (`version_requerida`), y no es lo mismo que mandarla ilegible.
    const leida = leerVersion(req.body?.version);
    if (!leida.ok) return res.status(400).json({ error: leida.error });

    const quote = await prisma.quote.findFirst({
      where: { id, merchantId: req.merchantId },
      include: { Invoice: true },
    });
    if (!quote) return res.status(404).json({ error: 'quote_not_found' });

    // SCRUM-1986m · qué tramos están facturados se mira bajo el cerrojo de serie, el mismo que toma quien emite,
    // y ahí mismo se guarda. `rectificadas` se lee antes, como en la emisión: no pide otra conexión dentro.
    // La fila del presupuesto va ANTES que la serie: quien la tenga cogida no nos deja esperando con la serie en la
    // mano, y nadie que emita bloquea esa fila (su factura solo la referencia, y eso no choca con este bloqueo).
    const rectificadas = await rectificadasEntre(quote.merchantId, quote.Invoice);
    const guardado = await prisma.$transaction(async (tx) => {
      await tx.$queryRaw`SELECT "id" FROM "quotes" WHERE "id" = ${quote.id} AND "merchantId" = ${quote.merchantId} FOR NO KEY UPDATE`;
      await tomarCerrojoDeSerie(tx, quote.merchantId);
      // SCRUM-2195 · los intocables son los tramos con una factura que VALE, no los N primeros.
      const suyas = await facturasDelPresupuesto(tx, quote.merchantId, quote.id);
      const { ocupados } = tramosDelPlan(quote, suyas, rectificadas);
      const val = validarEdicionPlan((quote as any).customBillingPlan, req.body?.customBillingPlan, ocupados);
      if (!val.ok) return { rechazo: val };
      // SCRUM-1986m · sin plan propio no hay tramos con los que comparar, pero lo facturado cuenta igual: con una
      // factura que vale es como tener el tramo 1 ya emitido, y sale el mismo 409 con su misma frase.
      const propio = (quote as any).customBillingPlan;
      if (!(Array.isArray(propio) && propio.length > 0) && facturasQueValen(suyas, rectificadas).length > 0) {
        const facturado = validarEdicionPlan([{}], req.body?.customBillingPlan, [0]);
        if (!facturado.ok) return { rechazo: facturado };
      }
      // 🔴 SCRUM-1285 · la versión va DENTRO del `where`, no en una comprobación previa: aquí
      // reemplazaba a ciegas, y un PATCH hecho sobre una versión vieja devolvía la base al plan viejo.
      const actualizado = await tx.quote.update({
        where: { id: quote.id, updatedAt: leida.version },
        data: { customBillingPlan: req.body.customBillingPlan },
      });
      return { actualizado, emitidas: ocupados.length };
    });
    if (guardado.rechazo) {
      // 409 para lo que choca con el estado (tramo ya facturado); 400 para un plan mal formado.
      const { error, message } = guardado.rechazo;
      return res.status(error === 'tramo_emitido_intocable' ? 409 : 400).json({ error, message });
    }
    const { actualizado, emitidas } = guardado;
    return res.json({ ok: true, customBillingPlan: actualizado.customBillingPlan, emitidas, version: actualizado.updatedAt });
  } catch (err: any) {
    if (esVersionSuperada(err)) return res.status(409).json({ error: ERROR_VERSION_SUPERADA });
    console.error('[PATCH /admin/quotes/:id/billing-plan]', err?.message || err);
    // SCRUM-1986m · no dio turno a tiempo y no se ha guardado nada. Sin `message`: el de las emisiones habla de crear
    // un documento, y aquí no se crea ninguno; la pantalla pone el suyo.
    if (esCerrojoSaturado(err)) return res.status(ESTADO_CERROJO_SATURADO).json({ error: cuerpoCerrojoSaturado().error });
    return res.status(500).json({ error: 'internal_error' });
  }
});

/** El 409 de `invoice-manual` cuando hay plan, se vea al leer el presupuesto o al ir a emitir (SCRUM-1986m). */
const TIENE_PLAN_DE_TRAMOS = {
  error: 'has_billing_plan',
  message: 'Este presupuesto tiene plan de tramos: su factura se emite por tramos, no a mano.',
};

router.post('/:id/invoice-manual', requireRole('admin'), async (req, res) => {
  try {
    const quoteId = Number(req.params.id);
    if (!cabeEnColumnaInt(quoteId)) {
      return res.status(400).json({ error: 'invalid_quote_id' });
    }

    const quote = await prisma.quote.findFirst({
      where: { id: quoteId, merchantId: req.merchantId }, // A12.1: scoped (regla 2)
      include: { merchant: true, customer: true, Invoice: true },
    });

    if (!quote) return res.status(404).json({ error: 'quote_not_found' });
    if (quote.status !== 'accepted') {
      return res.status(409).json({ error: 'quote_not_accepted', message: 'Solo disponible tras aceptar el presupuesto.' });
    }
    if (!quote.merchant || !quote.customer) {
      return res.status(500).json({ error: 'quote_missing_relations' });
    }
    // SCRUM-1027 · regla 24 (enmienda SCRUM-612c): mismo gate que `/:id/invoice`, arriba en este
    // fichero — con el interruptor en OFF, en España, no se emite NINGÚN documento, tampoco a mano.
    if (getEmissionMode(quote.merchant) === 'receipt') {
      return res.status(409).json({ error: 'facturacion_no_disponible', message: MICROCOPY_PENDIENTE_1027 });
    }

    // FAIL-CLOSED 1 — esta vía es SOLO para los que no tienen tramos. Con plan, la factura sale
    // por su cadena de siempre: dos vías compitiendo por el mismo presupuesto es como se emite
    // dos veces lo mismo, y una factura emitida no se borra (regla 29).
    const plan = resolveBillingPlan(quote);
    if (plan.length > 0) {
      return res.status(409).json(TIENE_PLAN_DE_TRAMOS);
    }

    // FAIL-CLOSED 2 — UN documento por presupuesto. No es una restricción técnica: es la regla 29
    // (lo emitido no se edita ni se borra). Un segundo documento por el mismo total no sería una
    // corrección, sería un duplicado, y eso se arregla con anulación o R1, no emitiendo otra vez.
    // SCRUM-2195 · «documento» es el que sigue valiendo: anulado o rectificado entero, se puede hacer otro.
    const rectificadas = await rectificadasEntre(quote.merchantId, quote.Invoice);
    const existingInvoices = facturasQueValen(quote.Invoice, rectificadas);
    if (existingInvoices.length > 0) {
      return res.status(409).json({
        error: 'already_invoiced',
        message: YA_TIENE_FACTURA.message,
      });
    }

    // FAIL-CLOSED 3 — sin líneas no se emite. El guard de SCRUM-149 ya impide SELLAR una factura
    // sin líneas, pero para entonces la factura ya existe y ha consumido número de serie. Aquí se
    // para antes: mejor no crear el documento que crear uno que no se puede sellar.
    const quoteLines = lineasParaFacturar(quote); // SCRUM-887: el dto de línea, aplicado
    // SCRUM-887 · un C no factura (la pieza deja sus líneas a 0). Antes del portón, para decir POR QUÉ.
    if (tieneDescuentoGlobalConVariosIva(quote)) {
      return res.status(409).json({ error: ERROR_DESCUENTO_GLOBAL_VARIOS_IVA, message: COPY_FACTURAR_CON_DESCUENTO_GLOBAL_VARIOS_IVA });
    }
    if (quoteLines.length === 0) {
      return res.status(409).json({
        error: 'quote_without_lines',
        message: 'Este presupuesto no tiene líneas: añade al menos una antes de facturar.',
      });
    }

    // Un solo tramo al 100 %: el mismo camino que un tramo cualquiera, con el plan sintético.
    //
    // EL OBJETIVO SALE DE LAS LÍNEAS, NO DEL `total` GUARDADO DEL PRESUPUESTO. En la vía de
    // tramos hay algo que repartir y el objetivo se calcula sobre `quote.total`; aquí no se
    // reparte nada —es el documento entero—, así que tomar el total guardado solo añadiría una
    // fuente de verdad rival: si ese campo quedó desfasado respecto a sus líneas, reconciliar
    // contra él ESCALARÍA los precios de las líneas para cuadrar con una cifra vieja, y eso se
    // sella en la huella. SCRUM-141 al pie de la letra: el importe es CONSECUENCIA de las
    // líneas. Con el objetivo igual a su propio bruto, la reconciliación no toca nada.
    const planManual = [{ index: 0, percentage: 1, label: 'manual_total' }];
    const scaledLines = stageLinesReconciled(quoteLines, planManual, 0, grossOfLines(quoteLines));
    const invoiceAmount = grossOfLines(scaledLines);
    const merchant = quote.merchant;

    // SCRUM-246 · ANTES de pedir número. Si no hay nada que cobrar, no se emite y la serie
    // ni se entera: comprobarlo DESPUÉS obligaría a modificar una factura ya numerada o a
    // deshacerla, y deshacer es lo que crea el hueco que hay que justificar ante Hacienda.
    exigirLineasFacturables(scaledLines);
    // SCRUM-771 · y que el tipo de IVA EXISTA. Mismo sitio y misma razón que la línea de
    // arriba: ANTES de pedir número, nunca después. Deriva de `invalidTipoIva`; aquí no
    // hay segunda lista de tipos. El emisor no lo comprueba, y no se toca (regla 38).
    exigirTiposDeIvaEmitibles(scaledLines);

    // SCRUM-729 · el congelado, fuera de la transacción como en los otros seis sitios.
    const clienteCongeladoEntera = await congelarCliente(prisma, quote.merchantId, quote.customerId);
    // SCRUM-665 · idem para el emisor. `merchant` (= `quote.merchant`) ya viene completo: sin
    // viaje nuevo.
    const emisorCongeladoEntera = congelarEmisorDesdeFicha(merchant);

    const invoice = await prisma.$transaction(async (tx) => {
      // SCRUM-2195 · la misma pregunta de arriba, bajo el cerrojo de serie y ANTES de pedir número
      // (SCRUM-814).
      await tomarCerrojoDeSerie(tx, quote.merchantId);
      await exigirPlazosVigentes(tx, quote, plan); // SCRUM-1986m · sigue sin plan de tramos
      const suyas = await facturasDelPresupuesto(tx, quote.merchantId, quote.id);
      if (facturasQueValen(suyas, rectificadas).length > 0) return null;
      const invoiceNumber = await allocateInvoiceNumber(tx, quote.merchantId, {
        camino: 'C4', actor: actorDeRequest(req),
      });
      return crearFacturaEmitida(tx, clienteCongeladoEntera, emisorCongeladoEntera, {
        merchantId: quote.merchantId,
        customerId: quote.customerId,
        quoteId: quote.id,
        number: invoiceNumber,
        type: 'F1',
        total: invoiceAmount.toFixed(2),
        stageLabel: null, // no es un tramo: es el documento entero
        docFooterText: quote.docFooterText ?? null, // SCRUM-1787l (c.22345 ②⑤): las Observaciones; la cabecera NO
        payMethods: formasDePagoACongelar({ presupuesto: quote, merchant: quote.merchant, importe: Number(invoiceAmount), moneda: quote.currency.toUpperCase() }) ?? undefined, // SCRUM-1805 (c.22404, c.22429)
        currency: quote.currency,
        lines: scaledLines,
        pdfUrl: 'PENDING_PDF',
        qrData: 'PENDING_QR',
        registerId: null,
      });
    });

    if (!invoice) { // la otra petición llegó antes: el mismo 409 de la comprobación de arriba
      return res.status(409).json({ error: 'already_invoiced', message: YA_TIENE_FACTURA.message });
    }

    // VeriFactu exactamente igual que en la vía de tramos (V0-0: nunca a justificantes).
    // SCRUM-205: punto único de sellado, después del commit.
    const vfApplied = (await sellarTrasEmision(invoice, merchant, prisma)).estado === SELLADO_HECHO;

    return res.status(201).json({
      id: invoice.id,
      number: invoice.number,
      total: invoice.total.toString(),
      currency: invoice.currency,
      createdAt: invoice.createdAt,
      percentage: 1,
      veriFactu: vfApplied,
    });
  } catch (err) {
    if (sonPlazosCambiados(err)) return res.status(409).json(TIENE_PLAN_DE_TRAMOS); // SCRUM-1986m
    console.error('[POST /admin/quotes/:id/invoice-manual] error', err);
    // SCRUM-246: no hay nada que cobrar. No se ha emitido NI consumido número, así que el
    // profesional arregla el presupuesto y vuelve — la serie sigue intacta.
    if (esErrorSinLineas(err)) {
      return res.status(409).json({ error: ERROR_SIN_LINEAS, message: COPY_ADMIN_SIN_LINEAS });
    }
    // SCRUM-2018 · una línea con un gasto ya facturado: tampoco se ha emitido ni consumido número.
    if (esErrorGastoYaFacturado(err)) {
      return res.status(409).json({ error: ERROR_GASTO_YA_FACTURADO, gastoIds: err.gastoIds });
    }
    if (esCerrojoSaturado(err)) return res.status(ESTADO_CERROJO_SATURADO).json(cuerpoCerrojoSaturado()); // SCRUM-1986m
    return res.status(500).json({ error: 'internal_error' });
  }
});

/**
 * POST /admin/quotes/:id/send-whatsapp
 * Envía el presupuesto por WhatsApp directamente via API de Meta.
 * Ya NO usa n8n.
 */
router.post('/:id/send-whatsapp', async (req, res) => {
  try {
    const id = Number(req.params.id);
    if (!cabeEnColumnaInt(id)) {
      return res.status(400).json({ ok: false, error: 'invalid_id' });
    }

    // SCRUM-1555 · la misma puerta que la ficha: el ajeno contesta igual que el que no existe.
    // Antes llegaba a `sendQuoteWhatsAppToCustomer` y contestaba 400 «falta teléfono»: eso
    // confirmaba que el documento existe aunque no se pudiera ver.
    if (!(await puedeVerElPresupuesto(quienPideDe(req), id))) {
      return res.status(404).json({ ok: false, error: 'not_found' });
    }

    // A15.2: la lógica vive en sendQuoteWhatsAppToCustomer (texto K1 + guards
    // intactos) para que "Aprobar y enviar" del ciclo de mantenimientos sea
    // EXACTAMENTE el flujo normal. Aquí solo se mapean reasons → HTTP de siempre.
    const result = await sendQuoteWhatsAppToCustomer(id, req.merchantId);

    if (!result.ok) {
      switch (result.reason) {
        // Precondición real: nunca se intentó el envío — sin `sent`.
        case 'not_found':
          return res.status(404).json({ ok: false, error: 'not_found' });
        case 'customer_missing_phone':
          return res.status(400).json({ ok: false, error: 'customer_missing_phone' });
        case 'invalid_phone_format':
          return res.status(400).json({ ok: false, error: 'invalid_phone_format' });
        case 'pending_approval':
          return res.status(409).json({ ok: false, error: 'pending_approval' });
        case 'quote_has_newer_version': // SCRUM-1444m
          return res.status(409).json(result.rechazo);
        // SCRUM-126: envío intentado, no salió — SIEMPRE 200. El motivo (`error`) es el del
        // vocabulario compartido (src/lib/sendOutcome.ts).
        // SCRUM-1465: la FRASE de la baja y las de los dos topes son las del presupuesto
        // (`ENVIO_NO_SALIO`), no las del diccionario.
        case 'wa_opt_out':
          return res.status(200).json(sendFailureBody('wa_opt_out', { message: ENVIO_NO_SALIO.baja }));
        case 'daily_cap':
          return res.status(200).json(sendFailureBody('daily_cap', { message: ENVIO_NO_SALIO.topeDelNegocio }));
        case 'customer_daily_cap':
          return res.status(200).json(sendFailureBody('customer_daily_cap', { message: ENVIO_NO_SALIO.topePorCliente }));
        // El aviso de la demo sigue con la frase del diccionario: sólo se alcanza en el merchant 1.
        case 'demo_safe_numbers':
          return res.status(200).json(sendFailureBody(result.reason));
        default:
          // SCRUM-2202i · la puerta de envíos lo cortó antes de intentarlo: es un no, no una duda. Código propio,
          // porque en el presupuesto `whatsapp_send_failed` es «no se sabe», y la frase que ya da el albarán.
          if (result.seguroQueNo) {
            return res.status(200).json({ ...sendFailureBody('whatsapp_send_failed', { detail: result.error }), error: 'whatsapp_no_salio' });
          }
          // P3-2: NO devolver un 502 crudo.
          // SCRUM-1465: lo que contestó Meta (en inglés y con su código) o el error de red ya no
          // van en la frase que lee el profesional. No se pierden: viajan en `detail`, y
          // `whatsapp.ts` los deja en el log y en la fila del mensaje.
          return res.status(200).json(sendFailureBody('whatsapp_send_failed', {
            message: ENVIO_NO_SALIO.noSeSabe,
            detail: result.error,
          }));
      }
    }

    return res.json(sendSuccessBody({
      quote_id: result.quoteId,
      to: result.to,
    }));
  } catch (err) {
    console.error('[POST /admin/quotes/:id/send-whatsapp]', err);
    return res.status(500).json({ ok: false, error: 'internal_error' });
  }
});

/**
 * POST /admin/quotes/:id/enlace — la llave del enlace público, creándola si no la hay (SCRUM-1653).
 * La pide la ficha cuando un envío ha fallado y hace falta un enlace que copiar: leer no la crea.
 * Misma puerta que la ficha. El comercio se filtra AQUÍ: a un admin, `puedeVerElPresupuesto` le dice
 * que sí sin mirar de quién es, y `ensureQuoteDecisionToken` busca solo por id.
 */
router.post('/:id/enlace', async (req, res) => {
  try {
    const id = Number(req.params.id);
    if (!cabeEnColumnaInt(id)) return res.status(400).json({ ok: false, error: 'invalid_id' });
    if (!(await puedeVerElPresupuesto(quienPideDe(req), id))) return res.status(404).json({ ok: false, error: 'not_found' });
    const quote = await prisma.quote.findFirst({ where: { id, merchantId: req.merchantId }, select: { id: true, status: true } });
    if (!quote) return res.status(404).json({ ok: false, error: 'not_found' });
    // SCRUM-1653b · la misma regla que WhatsApp y correo: sin aprobar no sale para nadie, tampoco para el jefe.
    if (quote.status === 'pending_approval') return res.status(409).json({ ok: false, error: 'pending_approval' });
    return res.json({ ok: true, payToken: await ensureQuoteDecisionToken(quote.id, prisma) });
  } catch (err) {
    console.error('[POST /admin/quotes/:id/enlace]', err);
    return res.status(500).json({ ok: false, error: 'internal_error' });
  }
});

/**
 * POST /admin/quotes/:id/enlace-copiado — el profesional ha copiado el enlace: cuenta como entregarlo
 * (SCRUM-1297). Un borrador pasa a enviado; lo que ya no es borrador se queda como está. No envía nada.
 */
router.post('/:id/enlace-copiado', async (req, res) => {
  try {
    const id = Number(req.params.id);
    if (!cabeEnColumnaInt(id)) return res.status(400).json({ ok: false, error: 'invalid_id' });
    if (!(await puedeVerElPresupuesto(quienPideDe(req), id))) return res.status(404).json({ ok: false, error: 'not_found' });
    const leer = () => prisma.quote.findFirst({
      where: { id, merchantId: req.merchantId },
      select: { id: true, merchantId: true, customerId: true, quoteNumber: true, revision: true, status: true },
    });
    const quote = await leer();
    if (!quote) return res.status(404).json({ ok: false, error: 'not_found' });
    if (quote.status === 'pending_approval') return res.status(409).json({ ok: false, error: 'pending_approval' });
    if (quote.status !== 'draft') return res.json({ ok: true, status: quote.status });
    if (await entregarPorEnlace(quote)) return res.json({ ok: true, status: 'sent' });
    // Otra pulsación, u otro envío, se adelantó: se contesta el estado que ha quedado.
    return res.json({ ok: true, status: (await leer())?.status ?? quote.status });
  } catch (err) {
    console.error('[POST /admin/quotes/:id/enlace-copiado]', err);
    return res.status(500).json({ ok: false, error: 'internal_error' });
  }
});

/**
 * GET /admin/quotes/:id/pdf — sirve el PDF del presupuesto REGENERÁNDOLO
 * bajo demanda (mismo patrón que /admin/invoices/:id/pdf, P0-2): el fs de
 * Railway es efímero y el fichero de quote.pdfUrl muere en cada deploy.
 * Si el cliente firmó (quote.signatureUrl), el PDF sale SIEMPRE con la firma
 * y la fecha (feedback fundador: "la firma debería ir dentro").
 */
router.get('/:id/pdf', async (req, res) => {
  try {
    const id = Number(req.params.id);
    if (!cabeEnColumnaInt(id)) return res.status(400).json({ error: 'invalid_id' });
    // SCRUM-1555 · la misma puerta que la ficha: el PDF de un presupuesto ajeno no se sirve.
    if (!(await puedeVerElPresupuesto(quienPideDe(req), id))) return res.status(404).json({ error: 'not_found' });

    const quote = await prisma.quote.findFirst({
      where: { id, merchantId: req.merchantId }, // multi-tenant
      include: { merchant: true, customer: true },
    });
    if (!quote) return res.status(404).json({ error: 'not_found' });

    const { generateQuotePdf } = await import('../../../../lib/pdf');
    const pdf = await generateQuotePdf(paramsDePresupuestoParaPdf({
      // SCRUM-734 · la puerta que SOBRESCRIBE `quote.pdfUrl`, o sea la que acaba en manos del
      // cliente, era la que menos campos conocía: le faltaban `modoIva`, `clausulas` y
      // `clausulasExcluidas` (y `discountGlobalAmount` hasta SCRUM-731). Ya no enumera nada.
      quote, merchant: quote.merchant, customer: quote.customer, fotos: await fotosParaElPdf(prisma, quote),
    }));

    await prisma.quote.update({ where: { id }, data: { pdfUrl: pdf.publicUrlPath } }).catch(() => {});

    res.setHeader('Content-Type', 'application/pdf');
    res.setHeader('Content-Disposition', `inline; filename="presupuesto-${numeroQueImprimeElPapel(quote)}.pdf"`);
    // SCRUM-822 · `root` obligatorio: sin él `send` aplica su regla de dotfiles a la ruta
    // ABSOLUTA entera y devuelve 404 si el árbol vive bajo un directorio con punto.
    return res.sendFile(path.basename(pdf.outPath), { root: path.dirname(pdf.outPath) });
  } catch (err) {
    console.error('[GET /admin/quotes/:id/pdf]', err);
    return res.status(500).json({ error: 'internal_error' });
  }
});

/**
 * POST /admin/quotes/:id/send-email — A2.3: envía el presupuesto al cliente
 * por email (Resend, link a /pay/quote/:id). Mismo efecto de estado que el
 * envío por WhatsApp: draft → sent (máquina L: "envío").
 */
router.post('/:id/send-email', async (req, res) => {
  try {
    const id = Number(req.params.id);
    if (!cabeEnColumnaInt(id)) return res.status(400).json({ error: 'invalid_id' });
    // SCRUM-1555 · la misma puerta que la ficha. Antes un ajeno recibía 400 «falta correo», que
    // confirmaba que el documento existe.
    if (!(await puedeVerElPresupuesto(quienPideDe(req), id))) return res.status(404).json({ ok: false, error: 'not_found' });

    const quote = await prisma.quote.findFirst({
      where: { id, merchantId: req.merchantId },
      select: { id: true, quoteNumber: true, revision: true, status: true, total: true, currency: true, merchantId: true, customerId: true, customer: { select: { email: true } },
        seriesYear: true, createdAt: true, merchant: { select: { timezone: true, country: true } } }, // SCRUM-1444m
    });
    if (!quote) return res.status(404).json({ ok: false, error: 'not_found' });
    if (quote.status === 'pending_approval') return res.status(409).json({ ok: false, error: 'pending_approval' });
    if (!quote.customer?.email) return res.status(400).json({ ok: false, error: 'customer_missing_email' });
    if (await estaSustituido(quote, quote.merchant)) return res.status(409).json(rechazoDelEnvioSustituido(quote.merchant)); // SCRUM-1444m

    const { sendQuoteEmail } = await import('../../../messaging/domain/email.service');
    const enviado = await sendQuoteEmail({ quoteId: id, prisma });
    if (enviado?.repetido) return res.json(sendSuccessBody()); // SCRUM-2202: ya salió, y su apunte ya está hecho

    // SCRUM-1465 · EL CORREO YA SALIÓ. Lo que sigue es el apunte, y si falla NO puede caer en el
    // `catch` de abajo: ese `catch` contesta «no se pudo enviar», el profesional reintenta y el
    // cliente recibe el presupuesto dos veces. Mismo criterio que el WhatsApp (`sendQuote.service`).
    try {
      if (quote.status === 'draft') {
        await prisma.quote.update({ where: { id }, data: { status: 'sent' } });
      }

      recordCustomerEvent({
        merchantId: quote.merchantId,
        customerId: quote.customerId,
        type: 'quote_sent',
        title: `Presupuesto #${numeroQueImprimeElPapel(quote)} enviado por email`,
        detail: formatMoneyEs(quote.total, quote.currency), // SCRUM-1288: el historial, en es-ES como el resto del panel
        meta: metaDeEntrega(quote.id, 'email'),
      });
    } catch (errDelApunte: any) {
      console.error(
        `[POST /admin/quotes/:id/send-email] el presupuesto ${id} SALIÓ por email y no se pudo apuntar (sigue como «${quote.status}»):`,
        errDelApunte?.message || errDelApunte,
      );
    }

    return res.json(sendSuccessBody());
  } catch (err: any) {
    if (err?.message === 'customer_missing_email') {
      return res.status(400).json({ ok: false, error: 'customer_missing_email' });
    }
    console.error('[POST /admin/quotes/:id/send-email]', err?.message || err);
    return res.status(200).json(sendFailureBody('email_send_failed', {
      message: ENVIO_NO_SALIO.emailNoSeSabe,
    }));
  }
});

/**
 * POST /admin/quotes/:id/approve — aprueba una cotización pendiente (ENT-2). Solo admin.
 */
// SCRUM-55: gate inline (`if req.userRole !== 'admin'`) → requireRole. Mismo
// comportamiento; ahora la red fail-closed lo ve.
router.post('/:id/approve', requireRole('admin'), async (req, res) => {
  try {
    const id = Number(req.params.id);
    if (!cabeEnColumnaInt(id)) return res.status(400).json({ error: 'invalid_id' });

    const quote = await prisma.quote.findFirst({
      where: { id, merchantId: req.merchantId },
      select: {
        id: true, quoteNumber: true, revision: true, status: true, total: true, currency: true, teamMemberId: true,
        customer: { select: { name: true } },
      },
    });
    if (!quote) return res.status(404).json({ error: 'not_found' });
    if (quote.status !== 'pending_approval') {
      return res.status(409).json({ error: 'not_pending_approval' });
    }

    await prisma.quote.update({ where: { id }, data: { status: 'draft' } });

    // Avisar por email al técnico que creó el presupuesto (si tiene email) — fire-and-forget
    if (quote.teamMemberId) {
      const tech = await prisma.teamMember.findUnique({
        where: { id: quote.teamMemberId },
        select: { email: true, name: true },
      }).catch(() => null);
      if (tech?.email) {
        // SCRUM-477 · ⚠️ SIGUE SIN `await`: la aprobación ya está hecha y un aviso que no sale NO
        // puede tumbarla. Lo que cambia es que ahora deja constancia de a qué técnico no se avisó.
        conConstancia('presupuesto_aprobado_tecnico', tech.email, sendTechQuoteApprovedEmail({
          merchantId: req.merchantId, // SCRUM-508: para que el aviso deje fila
          techEmail: tech.email,
          techName: tech.name || '',
          quoteId: numeroQueImprimeElPapel(quote), // A1.2: solo display en el email
          customerName: quote.customer?.name || 'el cliente',
          total: Number(quote.total), // SCRUM-1288c: el número; el correo lo formatea con formatMoneyEs
          currency: quote.currency,
        }));
      }
    }

    return res.json({ ok: true, id, status: 'draft' });
  } catch (err) {
    console.error('[POST /admin/quotes/:id/approve]', err);
    return res.status(500).json({ error: 'internal_error' });
  }
});

/**
 * PUT /admin/quotes/:id/notes
 * Guarda notas internas (solo visibles en el BO, nunca al cliente)
 */
router.put('/:id/notes', async (req, res) => {
  try {
    const id = Number(req.params.id);
    if (!cabeEnColumnaInt(id)) return res.status(400).json({ error: 'invalid_id' });
    // SCRUM-1555 · la misma puerta que la ficha: un Técnico reescribía la nota de un compañero.
    if (!(await puedeVerElPresupuesto(quienPideDe(req), id))) return res.status(404).json({ error: 'not_found' });
    const notes = req.body?.notes !== undefined ? String(req.body.notes ?? '') : null;
    const r = await prisma.quote.updateMany({
      where: { id, merchantId: req.merchantId },
      data: { internalNotes: notes || null },
    });
    // 0 filas = no existe. Antes contestaba `ok: true` igual: decía que había guardado algo que no
    // (mismo criterio que `/tags`).
    if (r.count === 0) return res.status(404).json({ error: 'not_found' });
    return res.json({ ok: true });
  } catch (err) {
    console.error('[PUT /admin/quotes/:id/notes]', err);
    return res.status(500).json({ error: 'internal_error' });
  }
});

/**
 * PUT /admin/quotes/:id/tags — SCRUM-595 (DOC-05) · las etiquetas del presupuesto.
 *
 * Copia exacta de la forma de `PUT /:id/notes`, que es el metadato del documento que ya existia:
 * verbo, acotado por `:id`, tenencia en el `WHERE` y nada mas. Ni un patron nuevo.
 *
 * ⚠️ `requireRole('admin')` — y es MAS estricto que `/notes`, que no lo lleva. Se elige el gate
 * mas cerrado de los dos documentos a proposito: la ruta gemela vive en `invoicesAdmin`, donde
 * TODAS las escrituras lo llevan, y el mismo bloque con dos permisos distintos segun el documento
 * seria una asimetria que nadie decidio. Si el fundador quiere que el tecnico etiquete, es QUITAR
 * un gate —reversible y visible— y no anadirlo despues.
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
    const tocadas = await setQuoteTags(req.merchantId, id, bruto);
    // 0 filas = no es suyo o no existe. Un `ok: true` aqui le diria al profesional que ha
    // guardado algo que no se ha guardado.
    if (tocadas === 0) return res.status(404).json({ error: 'quote_not_found' });
    return res.json({ ok: true });
  } catch (err) {
    console.error('[PUT /admin/quotes/:id/tags]', err);
    return res.status(500).json({ error: 'internal_error' });
  }
});

/**
 * POST /admin/quotes/:id/archivar y /desarchivar — SCRUM-1273.
 *
 * Archivar es quitarlo de la lista, no un estado (`archivado.ts`): sólo se escribe `archivedAt`.
 * ⛔ Ni `status`, ni el sello, ni el documento (c.19605).
 *
 * `requireRole('admin')`, por el mismo motivo que `/tags`: es el gate más cerrado, y abrírselo al
 * técnico es quitarlo —reversible y visible—, no añadirlo después.
 *
 * El estado leído va en el `where` (patrón de SCRUM-1276): si alguien decide entre la lectura y la
 * escritura, no se archiva sobre lo que ya no es. Archivar dos veces no mueve la fecha; desarchivar
 * uno que no lo está no escribe nada.
 *
 * ⚠️ SIN auditoría, DECLARADO (SCRUM-1273 c.19655): `AuditAction` es una unión cerrada y ampliarla
 * es cambio de máster. Hoy NO queda registro de quién archivó. ⛔ No se usa una acción parecida de
 * las que ya existen: una acción que dice otra cosa es peor que ninguna.
 */
router.post('/:id/archivar', requireRole('admin'), async (req, res) => {
  try {
    const id = Number(req.params.id);
    if (!cabeEnColumnaInt(id)) return res.status(400).json({ error: 'invalid_id' });
    const leer = () => prisma.quote.findFirst({
      where: { id, merchantId: req.merchantId },
      select: { id: true, status: true, archivedAt: true },
    });
    const quote = await leer();
    if (!quote) return res.status(404).json({ error: 'quote_not_found' });
    if (quote.archivedAt) return res.json({ id: quote.id, archivedAt: quote.archivedAt });
    if (!puedeArchivarse(quote.status)) { // SCRUM-1917: con o sin cobro
      return res.status(409).json({ error: ERROR_NO_ARCHIVABLE, message: COPY_NO_ARCHIVABLE });
    }
    const archivedAt = new Date();
    const r = await prisma.quote.updateMany({
      where: { id, merchantId: req.merchantId, status: quote.status, archivedAt: null },
      data: { archivedAt },
    });
    if (r.count === 0) {
      // Algo cambió en medio: se contesta lo que contestaría una petición nueva.
      const ahora = await leer();
      if (!ahora) return res.status(404).json({ error: 'quote_not_found' });
      if (ahora.archivedAt) return res.json({ id: ahora.id, archivedAt: ahora.archivedAt });
      return res.status(409).json({ error: ERROR_NO_ARCHIVABLE, message: COPY_NO_ARCHIVABLE });
    }
    return res.json({ id, archivedAt });
  } catch (err) {
    console.error('[POST /admin/quotes/:id/archivar]', err);
    return res.status(500).json({ error: 'internal_error' });
  }
});

/**
 * SCRUM-1897 · ELIMINAR UN PRESUPUESTO. Las reglas y el cerrojo, en `quotes/domain/borradoPresupuesto.ts`.
 * `requireRole('admin')`, como archivar. 204 sin cuerpo; de otro comercio, 404 (no se confirma que
 * exista); con factura hija, 409 con CÓDIGO y sin frase (regla 39: la pantalla es de S2).
 *
 * ⚠️ SIN auditoría, DECLARADO, por el mismo motivo que archivar: `AuditAction` es una unión cerrada.
 */
router.delete('/:id', requireRole('admin'), async (req, res) => {
  try {
    const id = Number(req.params.id);
    if (!cabeEnColumnaInt(id)) return res.status(400).json({ error: 'invalid_id' });
    const r = await eliminarPresupuesto(req.merchantId!, id);
    if (r === 'no_existe') return res.status(404).json({ error: 'quote_not_found' });
    if (r === 'facturado') return res.status(409).json({ error: ERROR_PRESUPUESTO_FACTURADO });
    if (r === 'aceptado') return res.status(409).json({ error: ERROR_PRESUPUESTO_ACEPTADO });
    if (r === 'con_cobro') return res.status(409).json({ error: ERROR_PRESUPUESTO_CON_COBRO });
    return res.status(204).end();
  } catch (err) {
    console.error('[DELETE /admin/quotes/:id]', err);
    return res.status(500).json({ error: 'internal_error' });
  }
});

router.post('/:id/desarchivar', requireRole('admin'), async (req, res) => {
  try {
    const id = Number(req.params.id);
    if (!cabeEnColumnaInt(id)) return res.status(400).json({ error: 'invalid_id' });
    const r = await prisma.quote.updateMany({
      where: { id, merchantId: req.merchantId, archivedAt: { not: null } },
      data: { archivedAt: null },
    });
    if (r.count === 0) {
      const existe = await prisma.quote.findFirst({ where: { id, merchantId: req.merchantId }, select: { id: true } });
      if (!existe) return res.status(404).json({ error: 'quote_not_found' });
    }
    return res.json({ id, archivedAt: null });
  } catch (err) {
    console.error('[POST /admin/quotes/:id/desarchivar]', err);
    return res.status(500).json({ error: 'internal_error' });
  }
});

/**
 * GET /admin/quotes/:id
 * IMPORTANTE: siempre al final para no interceptar las rutas anteriores
 */
router.get('/:id', async (req, res) => {
  try {
    const id = Number(req.params.id);
    if (!cabeEnColumnaInt(id)) {
      return res.status(400).json({ error: 'invalid_id' });
    }

    // SCRUM-1403 · la misma puerta que la lista. El ajeno contesta igual que el que no existe.
    // Las facturas que trae la ficha de uno SUYO se le enseñan todas: es su presupuesto (c.17932).
    if (!(await puedeVerElPresupuesto(quienPideDe(req), id))) {
      return res.status(404).json({ error: 'not_found' });
    }

    const detail = await getQuoteDetailAdmin(id, req.merchantId); // A12.1: scoped
    // WA-0b: estado de entrega del último WhatsApp de este presupuesto (chip)
    const waDelivery = await getDeliveryStatus(req.merchantId, 'quote', id);
    // SCRUM-2155 y SCRUM-1558 b: si salió por correo, y qué fue del último intento.
    const { correoEnviado, ultimoCorreo } = await correoDelPresupuesto(req.merchantId!, id);
    // SCRUM-2155: si ALGÚN WhatsApp salió; `waDelivery` es solo el último.
    const whatsappEnviado = await whatsappDelPresupuestoSalio(req.merchantId!, id);

    // A15.1 (MANT-1, tras flag): en un presupuesto ACEPTADO cuya línea matchea
    // una categoría mantenible del gremio, el detalle ofrece el toggle "Crear
    // recordatorio de mantenimiento"; si ya hay plan, se muestra su estado.
    let maintenance: unknown;
    try {
      const merchant = await prisma.merchant.findUnique({
        where: { id: req.merchantId },
        select: { id: true, country: true, flags: true, trade: true },
      });
      if (merchant && isFlagEnabled('MAINTENANCE_ENABLED', { merchant })) {
        const plan = await prisma.maintenancePlan.findFirst({
          where: { merchantId: req.merchantId, quoteId: id, active: true },
          select: { id: true, title: true, intervalMonths: true, nextDueAt: true },
        });
        const suggestion = (detail as any)?.status === 'accepted' && !plan
          ? suggestMaintenance(merchant.trade, (detail as any)?.lines)
          : null;
        maintenance = {
          enabled: true,
          plan: plan ?? null,
          suggestion: suggestion
            ? { title: suggestion.title, intervalMonths: suggestion.intervalMonths, matchedConcept: suggestion.matchedConcept }
            : null,
        };
      }
    } catch (e) {
      console.error('[GET /admin/quotes/:id] maintenance enrich:', (e as Error)?.message);
    }

    // SCRUM-597 (DOC-07): quién lleva este documento. Viaja SIEMPRE, y una lista vacía significa
    // «sin asignar» — que es como está hoy todo lo que existe, y se comporta igual que siempre.
    const asignados = await leerAsignadosDeDocumento(
      prisma as unknown as ClienteDeAsignacionDeDocumento, 'quote', id,
    );
    // SCRUM-892 · el panel solo dice «Firmado digitalmente» si la firma guardada tiene TRAZO. Se
    // decide aquí, con el mismo criterio que rechaza al aceptar, y no en el navegador a ojo: hay
    // filas ya guardadas con `signatureUrl = "data:,"` que no se tocan.
    const firmaConTrazo = firmaTieneTrazo((detail as { signatureUrl?: unknown } | null)?.signatureUrl);
    // SCRUM-984 · A QUÉ TRABAJO IR PARA ABRIR UN ALBARÁN DESDE AQUÍ. La respuesta es la del buscador
    // de Albaranes (ALB-01), no una lectura propia de `Quote.jobId`: misma regla, mismo técnico.
    // Solo dice si hay a dónde ir; que el botón se vea en `accepted` lo decide la pantalla.
    // Es una AYUDA de la pantalla, no el documento: si su lectura falla se registra y el detalle sale
    // SIN el campo (la pantalla no pinta el botón), como el bloque de mantenimiento de arriba. Un
    // aviso opcional no puede dejar al profesional sin ver su presupuesto.
    let albaranOrigen: AlbaranOrigen | undefined;
    try {
      albaranOrigen = await albaranOrigenDelPresupuesto({
        merchantId: req.merchantId!,
        quoteId: id,
        number: (detail as { number: number | string }).number,
        userRole: req.userRole,
        teamMemberId: req.teamMemberId ?? null,
      });
    } catch (e) {
      console.error('[GET /admin/quotes/:id] albaranOrigen:', (e as Error)?.message);
    }
    // SCRUM-1297 · si se entregó copiando el enlace. Es una ayuda para pintar «Enviada»: si no se puede leer,
    // la ficha sale sin el dato, como el albarán de arriba.
    let enlaceEntregado = false;
    try {
      const customerId = (detail as { customer?: { id?: number } | null }).customer?.id;
      if (customerId) enlaceEntregado = await seEntregoPorEnlace({ id, merchantId: req.merchantId!, customerId });
    } catch (e) {
      console.error('[GET /admin/quotes/:id] enlaceEntregado:', (e as Error)?.message);
    }
    const cuerpo = { ...detail, firmaConTrazo, waDelivery, whatsappEnviado, enlaceEntregado, correoEnviado, ultimoCorreo, asignados, ...(albaranOrigen ? { albaranOrigen } : {}), ...(maintenance ? { maintenance } : {}) };
    // SCRUM-1762as · al operario le llegan qué facturas hay y si siguen valiendo; ni lo que suman ni cómo va su cobro.
    const { charge: _cobro, ...sinCobro } = cuerpo;
    return res.json(veEconomiaDelNegocio(req.userRole) ? cuerpo : sinCosteEnDocumento({ ...sinCobro, invoices: detail.invoices.map((f) => ({ ...facturaEnUnaFila(f), vale: f.vale })) } as unknown as Record<string, unknown>));
  } catch (err: any) {
    console.error('[GET /admin/quotes/:id]', err);
    if (err.message === 'quote_not_found') {
      return res.status(404).json({ error: 'not_found' });
    }
    return res.status(500).json({ error: 'internal_error' });
  }
});

/**
 * PATCH /admin/quotes/:id/asignados — SCRUM-597 (DOC-07) · ASIGNAR USUARIOS AL DOCUMENTO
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
    const documento = await prisma.quote.findFirst({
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
      await escribirAsignadosDeDocumento(tx as unknown as ClienteDeAsignacionDeDocumento, 'quote', id, ids);
    });

    const asignados = await leerAsignadosDeDocumento(
      prisma as unknown as ClienteDeAsignacionDeDocumento, 'quote', id,
    );
    return res.json({ ok: true, asignados });
  } catch (err) {
    console.error('[PATCH /admin/quotes/:id/asignados]', err);
    return res.status(500).json({ error: 'internal_error' });
  }
});

export default router;