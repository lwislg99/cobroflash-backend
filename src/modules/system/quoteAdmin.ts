// src/modules/system/quoteAdmin.ts
import type { Prisma } from '@prisma/client';
import { prisma } from '../../core/db/prisma';
import { tagsParaPrisma } from './tagsDelCliente'; // SCRUM-595 (DOC-05): el MISMO mecanismo que CONT-07
import { allocateInvoiceNumber, isReceiptNumber } from '../invoicing/domain/invoiceNumber.service';
import { buildBillingPlanView } from '../quotes/domain/billingPlanView'; // SCRUM-34
import { facturasQueValen, tramosDelPlan } from '../quotes/domain/facturasQueValen'; // SCRUM-2195
import { rectificadasEntre } from '../quotes/domain/facturasQueValen.repo';
import { importeDeLaProximaFactura } from '../quotes/domain/importeDeLaProximaFactura'; // SCRUM-2163
import { getDeliveryStatusMany } from '../messaging/domain/whatsappLog.service'; // SCRUM-986
import { tieneNumeroDeContacto, canalDeWhatsApp } from '../../core/contacto/canalDeWhatsApp'; // SCRUM-1166 · SCRUM-1916
import { anioDeLaSerie, whereDelGrupo } from '../../core/documentos/grupoDelPresupuesto'; // SCRUM-1490
import { tieneDescuentoGlobalConVariosIva } from '../invoicing/domain/invoiceLines.service'; // SCRUM-887
import { ERROR_DESCUENTO_GLOBAL_VARIOS_IVA, COPY_REVISAR_CON_DESCUENTO_GLOBAL_VARIOS_IVA } from '../quotes/domain/descuentoGlobalConVariosIva'; // SCRUM-887
import {
  numeroConRevision, vistaDeRevisiones,
  numeroVisibleDelPresupuesto, // SCRUM-1444c

  // SCRUM-688 · el llamador que faltaba: crear una revision de verdad.
  nuevaRevisionDe, vigenteUnicaDe, REVISION_HEREDA,
} from '../quotes/domain/revision'; // SCRUM-655 (T6, fase B)
import { jsonAnulable } from '../../core/db/jsonAnulable'; // SCRUM-1188d

/**
 * SCRUM-606 (ALB-01) · EL TOPE DE ESTA LISTA, CON NOMBRE.
 *
 * Era un `100` suelto dentro del `findMany` y ahora se declara, porque hay un segundo lector que
 * necesita saberlo: el buscador de presupuestos de «Nuevo albarán» tiene que poder decirle al
 * profesional «hay más, afina la búsqueda» en vez de enseñar un recorte que parece el total.
 * Copiar el número allí habría sido el escalón 4 —duplicar con comentario—, y el día que este
 * `take` cambie el aviso mentiría sin que nada se entere.
 */
export const TOPE_LISTADO_QUOTES = 100;

/**
 * Lista de presupuestos para el panel admin.
 */
export async function listQuotesAdmin(
  merchantId: number,
  search?: string,
  status?: string,
  dateFrom?: Date | null,
  dateTo?: Date | null,
  // SCRUM-148: filtro por AUTOR del presupuesto (`Quote.teamMemberId`), para el detalle por
  // miembro del hub de Equipo. `null` = los del PROPIETARIO (no tiene fila en team_members,
  // así que su autoría se guarda como null); `undefined` = sin filtrar. Distinguir null de
  // undefined es exactamente el motivo de no escribir aquí un `if (teamMemberId)`: con `0` o
  // `null` ese if es falso y el filtro "del propietario" se caería en silencio, devolviendo
  // TODOS los presupuestos del negocio bajo el nombre de una persona.
  teamMemberId?: number | null,
  // SCRUM-1403 · el recorte de quien pregunta (`wherePresupuestosVisibles`). `null` = ve todo el
  // negocio, y entonces este `where` sale exactamente como salía.
  recorte: Prisma.QuoteWhereInput | null = null,
  // SCRUM-1273 · `false` = sin los archivados · `true` = SÓLO ésos · sin pasar = no filtra. Lo pasa
  // únicamente la lista de Presupuestos: archivar no saca de ningún otro sitio (c.19605, decisión 2),
  // y el otro llamador (`GET /admin/albaranes/presupuestos`) no lo pasa a propósito.
  archivados?: boolean,
) {
  const where: any = { merchantId };
  if (archivados !== undefined) where.archivedAt = archivados ? { not: null } : null;

  if (teamMemberId !== undefined) where.teamMemberId = teamMemberId;

  if (status && status !== 'all') {
    where.status = status;
  }

  if (search && search.trim() !== '') {
    const s = search.trim();
    const maybeId = Number(s);

    where.OR = [
      // A1.2: el usuario busca por el número que VE (por merchant); el id global
      // se mantiene para no romper búsquedas antiguas.
      ...(Number.isFinite(maybeId) ? [{ id: maybeId }, { quoteNumber: maybeId }] : []),
      { customer: { name:  { contains: s, mode: 'insensitive' } } },
      { customer: { phone: { contains: s, mode: 'insensitive' } } },
    ];
  }

  if (dateFrom || dateTo) {
    where.createdAt = {};
    if (dateFrom) where.createdAt.gte = dateFrom;
    if (dateTo)   where.createdAt.lte = dateTo;
  }

  // SCRUM-1403 · en `AND`, no en `OR`: el `OR` de arriba es el de la búsqueda, y mezclarlos
  // convertiría «los suyos» en «los suyos o los que casen con lo que busca». Y se suma al filtro
  // por autor: pedir los de un compañero devuelve, de esos, los que además son suyos.
  if (recorte) where.AND = [recorte];

  const quotes = await prisma.quote.findMany({
    where,
    include: {
      customer: true,
      charge: true,
    },
    orderBy: { id: 'desc' },
    take: TOPE_LISTADO_QUOTES, // SCRUM-606: el mismo número que lee el aviso de «hay más»
  });

  // SCRUM-986 · el chip de WhatsApp de cada fila: UNA consulta por la página de ids que acaba de
  // salir, no una por presupuesto. Es lo que el detalle ya calcula con `getDeliveryStatus`, con la
  // misma fila «última»; el técnico ve esta lista igual que el detalle, así que no se le enseña
  // nada nuevo.
  const entregas = await getDeliveryStatusMany(merchantId, 'quote', quotes.map((q) => q.id));

  return quotes.map((q) => {
    const primaryStatus =
      typeof q.status === 'string' ? q.status.toLowerCase() : 'draft';

    let derivedStatus = primaryStatus;

    // SCRUM-1762as · a quien lleva recorte (el operario) no se le dice si hay cobro ni cómo va.
    if (primaryStatus === 'draft' && q.charge && recorte === null) {
      const cs =
        typeof q.charge.status === 'string'
          ? q.charge.status.toLowerCase()
          : '';

      if (cs === 'paid' || cs === 'succeeded') {
        derivedStatus = 'paid';
      } else if (cs === 'pending') {
        derivedStatus = 'pending';
      } else if (cs === 'expired') {
        derivedStatus = 'expired';
      }
    }

    return {
      id: q.id,
      number: q.quoteNumber ?? q.id, // A1.2: número visible por merchant (fallback pre-backfill)
      numeroVisible: numeroVisibleDelPresupuesto(q), // SCRUM-1444c: el número HECHO; `number` sigue mientras S2 migra
      customerName: q.customer?.name ?? '—',
      customerPhone: q.customer?.phone ?? null,
      createdAt: q.createdAt,
      currency: q.currency ?? 'EUR',
      totalAmount: q.total,
      status: derivedStatus,
      ...(recorte === null ? { method: q.charge?.method ?? null, chargeId: q.charge?.id ?? null } : {}),
      internalNotes: q.internalNotes ?? null,
      // 🔴 SCRUM-595 (DOC-05) · EL QUINTO ESLABON, Y AQUI ES EL QUE MAS FACIL SE PIERDE.
      //
      // Esto NO es un `select` de Prisma: es una proyeccion A MANO. La consulta trae la fila
      // entera y lo que no se copie aqui NO SALE, aunque la columna exista y aunque el guardado
      // haya funcionado. Sin esta linea, el profesional escribiria la etiqueta, la lista se
      // recargaria sin ella, volveria a escribirla — y la tanda seguiria VERDE, porque el dato SI
      // estaria en la base. El defecto seria MUDO. Es el aviso de SCRUM-580, buscado ANTES.
      //
      // ⚠️ Y la FACTURA no lo necesita: `listInvoicesAdmin` devuelve `findMany` sin `select`, asi
      // que alli la columna sale sola. El quinto eslabon NO es simetrico entre los dos documentos.
      tags: q.tags ?? null,
      // SCRUM-986 · MISMO PROBLEMA DEL QUINTO ESLABÓN: proyección a mano. Sin esta línea el chip
      // se calcula y no sale. `null` = nunca se le envió por WhatsApp = sin chip.
      waDelivery: entregas.get(q.id) ?? null,
      // SCRUM-1273 · proyección a mano (el quinto eslabón de arriba): sin esta línea no sale.
      archivedAt: q.archivedAt ?? null,
    };
  });
}

/**
 * SCRUM-595 (DOC-05) · LAS ETIQUETAS DE UN PRESUPUESTO.
 *
 * Mismo mecanismo que el cliente: la decision es `normalizarTags` y la ortografia del NULL es
 * `tagsParaPrisma` — las dos compartidas, ninguna reescrita aqui.
 *
 * 🔴 LA TENENCIA VIVE EN EL `WHERE`, no en un `if` de JavaScript (regla 2). Es el mismo patron
 * que `PUT /:id/notes`: con `updateMany` acotado, un id ajeno no escribe nada y devuelve 0 — no
 * hace falta leer antes para comprobar de quien es, y por tanto no hay hueco entre la lectura y
 * la escritura.
 *
 * Devuelve cuantas filas ha tocado: 0 significa «no es tuyo o no existe», y el llamador lo
 * traduce a 404. Un `ok: true` sobre cero filas le diria al profesional que ha guardado algo.
 */
export async function setQuoteTags(merchantId: number, id: number, tags: unknown): Promise<number> {
  const valor = tagsParaPrisma(tags);
  // `undefined` es «no toques el campo», y esta ruta existe justo para tocarlo: si llegara aqui,
  // escribir seria inventarse una intencion. No pasa —la ruta valida antes—, pero un 0 es una
  // respuesta y `undefined` no lo es.
  if (valor === undefined) return 0;
  const r = await prisma.quote.updateMany({ where: { id, merchantId }, data: { tags: valor } });
  return r.count;
}

/**
 * SCRUM-1213 · tenencia FAIL-CLOSED (regla 2). Antes, sin `merchantId` el `where` se quedaba sin
 * filtro de merchant y servía, aceptaba o rechazaba el presupuesto de OTRO negocio. Ahora un
 * llamador que no lo pasa recibe lo mismo que un id ajeno: `quote_not_found`.
 */
function exigirMerchant(merchantId: number | null | undefined): number {
  if (merchantId == null) throw new Error('quote_not_found');
  return merchantId;
}

/**
 * Detalle completo de un presupuesto para el panel admin.
 */
export async function getQuoteDetailAdmin(id: number, merchantId?: number) {
  // A12.1: scoping multi-tenant (regla 2) — un id ajeno = not found
  const quote = await prisma.quote.findFirst({
    where: { id, merchantId: exigirMerchant(merchantId) },
    include: {
      merchant: true,
      customer: true,
      charge: true,
      Invoice: true,
    },
  });

  if (!quote) {
    throw new Error('quote_not_found');
  }

  // SCRUM-34: plan RESUELTO + siguiente tramo por CONTEO — la MISMA regla que usa
  // POST /admin/quotes/:id/invoice (plan[existingInvoices.length]) para que el label
  // de la UI nunca prometa un tramo distinto del que emitiría el endpoint.
  // SCRUM-2195 · y con la misma regla de cuáles valen: una anulada o rectificada entera no ocupa tramo.
  const rectificadas = await rectificadasEntre(quote.merchantId, quote.Invoice);
  const { ocupados } = tramosDelPlan(quote, quote.Invoice, rectificadas);
  const valen = facturasQueValen(quote.Invoice, rectificadas);
  const planView = buildBillingPlanView(quote as any, ocupados);

  // ── SCRUM-655 (T6, fase B) · QUÉ REVISIONES HAY Y CUÁL ESTÁ VIGENTE ───────────────────────
  // El «.1» de «P2004226.1» es una REVISIÓN, y vive en su columna: el número base no cambia.
  // El grupo es {merchantId, AÑO de la serie, quoteNumber} (SCRUM-1490: la serie es anual, y el 12
  // de 2026 no es hermano del 12 de 2027). 🔴 Y `quoteNumber` NULO NO ES UNA CLAVE: agrupar por
  // null metería en el mismo saco a todos los presupuestos sin numerar del merchant, que no tienen
  // nada que ver entre sí. Sin número, un presupuesto es su propio grupo — y eso es la verdad, no
  // un apaño: sin número no hay «P2004226» del que ser la revisión.
  const hermanas = quote.quoteNumber != null
    ? await prisma.quote.findMany({
        where: whereDelGrupo({
          merchantId: quote.merchantId, quoteNumber: quote.quoteNumber,
          anio: anioDeLaSerie(quote, quote.merchant),
        }, quote.merchant),
        select: { id: true, quoteNumber: true, revision: true, status: true,
                  signatureUrl: true, total: true, createdAt: true },
        orderBy: { revision: 'asc' },
      })
    : [{ id: quote.id, quoteNumber: quote.quoteNumber, revision: quote.revision,
         status: quote.status, signatureUrl: quote.signatureUrl,
         total: quote.total, createdAt: quote.createdAt }];

  const base = String(quote.quoteNumber ?? quote.id);
  const comoFila = (q: { id: number; revision: number; signatureUrl: string | null }) => ({
    id: q.id,
    numero: base,
    revision: q.revision,
    // «FIRMADO» se deriva de `signatureUrl`, NO de `acceptedAt` — el MISMO criterio que el libro
    // registro (`libroRegistro.repo.ts`) y el embudo de métricas: aceptar y firmar no son lo mismo.
    // Y el trazo NO VIAJA: `signatureUrl` es un data-URI con la firma del cliente y de aquí sale
    // sólo el booleano.
    firmado: q.signatureUrl != null,
  });
  // Toda la regla vive en el dominio: el suelo de ceguera y el «dos vigentes no es una respuesta».
  const vista = vistaDeRevisiones(comoFila(quote), hermanas.map(comoFila));
  const porId = new Map(hermanas.map((q) => [q.id, q]));
  const revisiones = vista.revisiones.map((r) => ({
    id: r.id,
    revision: r.revision,
    numero: numeroConRevision(r),
    numeroVisible: numeroVisibleDelPresupuesto(porId.get(r.id)!), // SCRUM-1444c
    status: porId.get(r.id)!.status,
    firmado: r.firmado,
    total: porId.get(r.id)!.total,
    createdAt: porId.get(r.id)!.createdAt,
    vigente: r.esVigente,
  }));

  return {
    id: quote.id,
    number: quote.quoteNumber ?? quote.id, // A1.2: número visible por merchant
    numeroVisible: numeroVisibleDelPresupuesto(quote), // SCRUM-1444c: el número HECHO; `number` sigue mientras S2 migra
    // SCRUM-655 (T6, fase B). `number` NO se toca: un presupuesto sin revisiones sale exactamente
    // como salía —enumerado y sin «.0»—, y todo lo que ya lo consume sigue leyendo lo mismo.
    revision: quote.revision,
    numeroConRevision: vista.numero,
    revisiones,
    vigenteId: vista.vigenteId,
    // SCRUM-95: token opaco del enlace público (patrón payToken de Charge.receiptToken,
    // jobs.routes.ts:157) — lo consume la vista admin para el enlace "copiar" de fallback.
    // SCRUM-1653 · la que HAYA, o `null`: abrir la ficha no crea nada. La crea `POST /admin/quotes/:id/enlace`.
    // SCRUM-1653b · pendiente de aprobar no hay enlace para nadie: la llave vuelve a salir al aprobarlo.
    payToken: quote.status === 'pending_approval' ? null : (quote.decisionToken ?? null),
    status: quote.status,
    createdAt: quote.createdAt,
    updatedAt: quote.updatedAt,
    // SCRUM-1273 · `null` = no archivado. La ficha lo enseña y ofrece «Desarchivar».
    archivedAt: quote.archivedAt ?? null,

    currency: quote.currency,
    total: quote.total,
    // SCRUM-2163 · lo que saldrá en la PRÓXIMA factura, con las funciones que emiten; `null` = no hay.
    // No es `total`: sin tramos la factura suma sus líneas, y puede separarse del guardado.
    importeProximaFactura: importeDeLaProximaFactura(quote, valen.length, planView.nextStage),
    // SCRUM-888 · el descuento global, en euros (`null` = no hay). Sin él, «Duplicar» copiaba el
    // presupuesto sin el global y a más precio (D6 de SCRUM-883), y el detalle no podía cuadrar
    // base e IVA con un `total` que sí lo lleva. Es precio, no margen: lo ve quien ve el total.
    discountGlobalAmount: quote.discountGlobalAmount ?? null,
    // SCRUM-1187 · la cabecera y el pie del documento (SCRUM-1174). Mismo motivo que el global:
    // sin ellos «Duplicar» copiaba el presupuesto sin sus textos, en silencio (SCRUM-1186).
    docHeaderText: quote.docHeaderText ?? null,
    docFooterText: quote.docFooterText ?? null,
    // SCRUM-1180 · los `id` de las cláusulas del negocio que ESTE presupuesto no lleva. Mismo motivo
    // otra vez: sin ellos «Duplicar» (`quotesDetailView.js`) copiaba el presupuesto con TODAS las
    // cláusulas, aunque el original quitara una. `[]` = las lleva todas; nunca `null` ambiguo.
    clausulasExcluidas: Array.isArray((quote as any).clausulasExcluidas) ? (quote as any).clausulasExcluidas : [],
    // SCRUM-1797 (pt. 2, servidor) · qué datos del cliente muestra el documento (A20.4). Mismo motivo
    // por cuarta vez: sin esto «Duplicar» salía con todas las casillas marcadas (SCRUM-1785 c.22265).
    // `null` = el presupuesto no guardó elección (el PDF lo lee como «todo visible»).
    docFields: quote.docFields ?? null,
    lines: quote.lines,
    pdfUrl: (quote as any).pdfUrl ?? null,
    signatureUrl: quote.signatureUrl ?? null,
    tiers: quote.tiers ?? null,
    selectedTierId: quote.selectedTierId ?? null,
    internalNotes: quote.internalNotes ?? null,
    // 🔴 SCRUM-595 · EL QUINTO ESLABON, SEGUNDA VEZ. El detalle es OTRA proyeccion explicita, y
    // se buscaron LAS DOS: sin esta linea la lista ensenaria las etiquetas y la ficha del
    // presupuesto saldria sin ellas, que es la misma perdida muda en otra pantalla.
    tags: quote.tags ?? null,
    
    merchant: {
      id: quote.merchant.id,
      name: quote.merchant.name,
      legalName: quote.merchant.legalName,
      taxId: quote.merchant.taxId,
      address: quote.merchant.address,
      whatsappPhone: quote.merchant.whatsappPhone,
      defaultCurrency: quote.merchant.defaultCurrency,
      logoUrl: quote.merchant.logoUrl,
    },

    customer: {
      id: quote.customer.id,
      name: quote.customer.name,
      phone: quote.customer.phone,
      email: quote.customer.email,
      notes: quote.customer.notes,
      // SCRUM-1166 · ¿hay ALGÚN número al que escribirle (móvil o fijo)? Se manda el BOOLEANO,
      // calculado con la MISMA función que usa el envío (`sendQuote.service.ts`), y no el móvil:
      // si la pantalla recibiera los números decidiría por su cuenta y el criterio viviría en dos
      // sitios. Sin esto la pantalla hacía `!!phone` y un cliente con sólo móvil salía «sin teléfono».
      tieneNumeroDeContacto: tieneNumeroDeContacto(quote.customer),
      // SCRUM-1916 · EL NÚMERO AL QUE SALE EL WHATSAPP, ya elegido: móvil si lo hay, si no el fijo. Con
      // LA MISMA función que el envío (`canalDeWhatsApp`), no una copia: si divergieran, la confirmación
      // (SCRUM-1907b) diría un número al que el mensaje no va. Sin ninguno, `null` (no `''`). El `mobile`
      // a secas sigue sin viajar (SCRUM-1166): la pantalla recibe la decisión, no los dos números.
      numeroDeWhatsApp: canalDeWhatsApp(quote.customer) || null,
    },

    charge: quote.charge
      ? {
          id: quote.charge.id,
          status: quote.charge.status,
          method: quote.charge.method,
          amount: quote.charge.amount,
          currency: quote.charge.currency,
          expiresAt: quote.charge.expiresAt,
          reference: quote.charge.reference,
        }
      : null,

    invoices: quote.Invoice.map((inv) => ({
      id: inv.id,
      number: inv.number,
      total: inv.total,
      currency: inv.currency,
      pdfUrl: inv.pdfUrl,
      createdAt: inv.createdAt,
      status: inv.status,         // SCRUM-34: el front ya lo consumía sin viajar (CTAs viejos = SCRUM-35)
      stageLabel: inv.stageLabel, // SCRUM-34: etiqueta del tramo (custom); null en presets
      vale: valen.includes(inv), // SCRUM-2195: `false` = anulada, rectificada entera o su rectificativa
      type: inv.type, // SCRUM-2195f: para decir «Rectificativa»; al operario se lo quita la ruta
    })),

    decision: {
      acceptedAt: quote.acceptedAt,
      rejectedAt: quote.rejectedAt,
      decisionChannel: quote.decisionChannel,
      decisionComment: quote.decisionComment,
      rejectionReason: quote.rejectionReason,
      paymentTerms: quote.paymentTerms,
      evidence: quote.evidence,
    },

    // SCRUM-34: plan de cobro resuelto para la UI (labels + % + importes exactos por
    // distributeStageAmounts) y siguiente tramo por conteo. hasCustomPlan distingue un
    // plan personalizado del default FULL_UPFRONT que resolveBillingPlan aplica a null.
    billingPlan: planView.billingPlan,
    tramosFacturados: ocupados, // SCRUM-2195: índices del plan con una factura que vale
    nextStage: planView.nextStage,
    hasCustomPlan: planView.hasCustomPlan,
  };
}

/**
 * Marca un presupuesto como aceptado (solo estado, sin crear cobros).
 */
export async function acceptQuoteAdmin(
  quoteId: number,
  params: {
    channel?: 'backoffice' | 'whatsapp' | 'other';
    comment?: string;
    paymentTerms?: string;
    evidence?: any;
  } = {},
  merchantId?: number, // A12.1: scoping multi-tenant (regla 2)
) {
  const quote = await prisma.quote.findFirst({
    where: { id: quoteId, merchantId: exigirMerchant(merchantId) },
  });

  if (!quote) {
    throw new Error('quote_not_found');
  }

  if (quote.status === 'accepted') {
    return quote;
  }

  if (quote.status === 'rejected') {
    throw new Error('quote_already_rejected');
  }

  const now = new Date();

  const updated = await prisma.quote.update({
    where: { id: quoteId },
    data: {
      status: 'accepted',
      acceptedAt: now,
      rejectedAt: null,
      decisionChannel: params.channel ?? 'backoffice',
      decisionComment: params.comment ?? null,
      paymentTerms: params.paymentTerms ?? quote.paymentTerms,
      evidence: params.evidence ?? quote.evidence,
      // SCRUM-1273 · una decisión sobre un presupuesto archivado lo devuelve a la lista (c.19605).
      archivedAt: null,
    },
  });

  return updated;
}

/**
 * Marca un presupuesto como rechazado.
 */
export async function rejectQuoteAdmin(
  quoteId: number,
  params: {
    channel?: 'backoffice' | 'whatsapp' | 'other';
    reason?: string;
    comment?: string;
    evidence?: any;
  } = {},
  merchantId?: number, // A12.1: scoping multi-tenant (regla 2)
) {
  const quote = await prisma.quote.findFirst({
    where: { id: quoteId, merchantId: exigirMerchant(merchantId) },
  });

  if (!quote) {
    throw new Error('quote_not_found');
  }

  if (quote.status === 'accepted') {
    throw new Error('quote_already_accepted');
  }

  if (quote.status === 'rejected') {
    return quote;
  }

  const now = new Date();

  const updated = await prisma.quote.update({
    where: { id: quoteId },
    data: {
      status: 'rejected',
      rejectedAt: now,
      acceptedAt: null,
      decisionChannel: params.channel ?? 'backoffice',
      rejectionReason: params.reason ?? null,
      decisionComment: params.comment ?? null,
      evidence: params.evidence ?? quote.evidence,
      // SCRUM-1273 · una decisión sobre un presupuesto archivado lo devuelve a la lista (c.19605).
      archivedAt: null,
    },
  });

  return updated;
}

/**
 * SCRUM-149: aquí vivía `createInvoiceFromQuoteAdmin`, RETIRADA (código muerto).
 *
 * Estaba importada en `quotesAdmin.routes.ts` pero ninguna ruta la llamaba, y si se hubiera
 * cableado habría emitido una factura con DOS defectos fiscales:
 *   · SIN copiar las líneas → `calcVatCuotaTotal` da 0,00 → la huella VeriFactu se sellaba
 *     declarando CERO IVA repercutido sobre un importe que sí lo lleva. Es el mismo "bug E2E
 *     V0-1" que la ruta viva (`POST /admin/quotes/:id/invoice`) documenta como ya corregido:
 *     se arregló en el camino vivo y quedó fosilizado en este.
 *   · Ignorando el plan de tramos (`total: quote.total` completo), saltándose SCRUM-27/32/141.
 *
 * NO se conserva "por si acaso": es un arma cargada. El caso que podría haberla justificado
 * —facturar un Trabajo con condiciones MANUAL/SIN_CONDICIONES, hoy no facturable por ninguna
 * vía— es un GAP REAL reconocido (SCRUM-150), y cuando toque se construye bien desde cero, no
 * resucitando algo que nace con el bug dentro.
 *
 * El guard que impide que esto vuelva a poder pasar vive en `applyVeriFactu`
 * (`invoicing/domain/verifactu.service.ts`): una factura sin líneas ya no se puede sellar.
 */

// ═════════════════════════════════════════════════════════════════════════════════════════
// SCRUM-688 · CREAR UNA REVISIÓN — el llamador que a `nuevaRevisionDe` le faltaba
//
// El motor de revisiones existía, estaba probado y tenía su trinquete (SCRUM-655b/661/686), y
// **ningún profesional podía llegar a él**: medido, 0 llamadores en `src/` y 0 rutas POST de las
// 93 de la app. «Construido ≠ alcanzable» en su forma pura.
//
// Aprobado por el fundador el 15-sep-2026: se crea desde la pantalla de revisiones, sobre la
// versión VIGENTE.
//
// ── 🔴 EL `select` SE DERIVA DE `REVISION_HEREDA`, NO SE ESCRIBE A MANO ───────────────────
//
// Es el hueco que SCRUM-688 declaró para este día: `nuevaRevisionDe` copia con
// `if (campo in anterior)`, así que **un campo clasificado que el llamador no traiga no viaja**,
// y los tests seguirían verdes. Escribir aquí una lista de campos a mano sería exactamente esa
// trampa: el día que alguien clasifique una columna nueva, la lista de allí crecería y ésta no.
//
// Derivándolo, la pregunta «¿trae el select todo lo clasificado?» no se puede contestar mal:
// es la MISMA lista. Y `tests/scrum688-crear-revision.test.mjs` lo censa con su suelo.
// ═════════════════════════════════════════════════════════════════════════════════════════

/** Lo que hay que leer de la versión anterior: lo que se hereda + lo que la función necesita. */
const SELECT_PARA_REVISION = Object.freeze(Object.fromEntries(
  // SCRUM-1490: `seriesYear` y `createdAt` dicen de qué AÑO de la serie es el grupo.
  [...REVISION_HEREDA, 'id', 'merchantId', 'quoteNumber', 'seriesYear', 'createdAt', 'revision', 'signatureUrl']
    .map((campo) => [campo, true]),
)) as Record<string, true>;

export class RevisionNoCreable extends Error {
  constructor(public readonly motivo: string, mensaje: string) {
    super(mensaje);
    this.name = 'RevisionNoCreable';
  }
}

// ── SCRUM-1188d (de paso) · UNA COLUMNA `Json?` VACÍA SE HEREDA VACÍA ──────────────────────
//
// `nuevaRevisionDe` copia cada campo tal cual se leyó, y una columna `Json?` a NULL de SQL se lee
// `null`. Ese `null` de JS, escrito de vuelta, NO es un NULL: Prisma guarda el valor JSON `null`
// (medido con la función de verdad contra Postgres: la revisión de un presupuesto sin niveles ni
// plan salía con las columnas de abajo OCUPADAS). Por Prisma se leen igual, así que no lo nota
// nadie hasta que una consulta pregunte `IS NULL`. `tags` es la que más pierde: su `null` quiere
// decir «no se declararon etiquetas» (SCRUM-595), y una columna ocupada dice lo contrario.
//
// Son las columnas `Json?` de `Quote` que están en `REVISION_HEREDA`. Que esta lista sea ESA
// intersección lo censa `tests/scrum1188d-la-revision-hereda-el-vacio.test.mjs` contra
// `prisma/schema.prisma`: una columna `Json?` nueva que se clasifique como heredada y no entre
// aquí sale roja.
export const JSON_ANULABLES_DE_LA_REVISION = Object.freeze([
  'docFields',
  'payMethods',
  'customBillingPlan',
  'tiers',
  'clausulasExcluidas',
  'tags',
] as const);

/** Los datos de `nuevaRevisionDe`, con «vacío» dicho en el lenguaje de Prisma. No muta la entrada. */
export function revisionParaLaBase(datos: Record<string, unknown>): Record<string, unknown> {
  const salida: Record<string, unknown> = { ...datos };
  for (const campo of JSON_ANULABLES_DE_LA_REVISION) {
    if (salida[campo] === null) salida[campo] = jsonAnulable(null);
  }
  return salida;
}

// ── SCRUM-1150c · DOS «CREAR REVISIÓN» A LA VEZ NO PUEDEN LEER EL MISMO MÁXIMO ─────────────
//
// Leer el máximo del grupo y crear la fila es un read-then-write, y en READ COMMITTED no se
// serializa solo. Medido contra Postgres (SCRUM-1150, comentario 19105, y otra vez el 13-oct-2026
// con 9 de 10): dos `POST /admin/quotes/:id/revisiones` a la vez leían las dos «la última es la
// .0» y las dos escribían la `.1`. Las dos contestaban 201, y desde ese momento la ficha de ese
// presupuesto daba 500 (`revisiones_dos_vigentes` al leer) sin que el profesional pudiera
// arreglarlo.
//
// El espacio del cerrojo es propio: 1748, 1749 y 1750 son de la emisión y 1751 del tope de
// WhatsApp, y no se comparten. Crear una revisión no espera a una factura, ni al revés. La
// segunda clave es el negocio: el grupo es (negocio, número) y sólo caben dos enteros.
// (Desde SCRUM-1490 el grupo es (negocio, año de la serie, número); el cerrojo sigue siendo por
// negocio, que los contiene a todos.)
//
// 🔴 NO HAY SEGUNDA RED, y se dice: `Quote` no tiene unicidad para (negocio, número, revisión).
// El cerrojo es la garantía; el índice único sería esquema (ALTER) y no depende de este código.
const REVISION_LOCK_NS = 1752;

/**
 * Lo mínimo que usa `decidirRevisionDe`. NO es `Prisma.TransactionClient`, y es a propósito (lo
 * cazó el guard de SCRUM-219, como a `LectorDeFichas`): la primera vez se le pasa el cliente
 * GLOBAL, y una firma que dijera «transacción» afirmaría lo contrario de lo que se hace.
 */
interface LectorDeRevisiones {
  quote: {
    findFirst(args: {
      // SCRUM-1519d: el cliente, del MISMO negocio (ver `decidirRevisionDe`).
      where: { id: number; merchantId: number; customer: { merchantId: number } };
      select: Record<string, true>;
    }): Promise<unknown>;
    findMany(args: {
      where: Prisma.QuoteWhereInput; // SCRUM-1490: {negocio, año de la serie, número} (`whereDelGrupo`)
      select: { id: true; revision: true; signatureUrl: true };
      orderBy: { revision: 'asc' };
    }): Promise<Array<{ id: number; revision: number; signatureUrl: string | null }>>;
  };
  // SCRUM-1490: la zona del negocio, que sólo decide el año de una fila anterior a la columna.
  merchant: {
    findUnique(args: {
      where: { id: number };
      select: { timezone: true };
    }): Promise<{ timezone: string | null } | null>;
  };
}

/**
 * Lee el grupo y decide SOBRE QUÉ versión se crea la revisión y con qué número. No escribe nada,
 * y lanza los rechazos (`RevisionNoCreable`, `RevisionesAmbiguas`, `CensoDeRevisionesCiego`).
 *
 * Se llama DOS veces (ver `crearRevisionDeQuote`), y por eso recibe el lector: la primera con el
 * cliente global, la segunda con el de la transacción, ya detrás del cerrojo.
 */
async function decidirRevisionDe(db: LectorDeRevisiones, merchantId: number, id: number) {
  // 🔴 SCRUM-1519d · EL CLIENTE TAMBIÉN TIENE QUE SER DE ESTE NEGOCIO, no sólo el presupuesto. La
  // revisión COPIA `customerId` de la versión de origen sin preguntar de quién es: con un
  // presupuesto propio que ya apuntara al cliente de otro comercio, nacía otra fila cruzada (J1,
  // SCRUM-1519 c.19192: CRUZA 2 de 2). Se exige en las DOS lecturas —la abierta y la vigente,
  // que es la que se copia— y contesta lo mismo que un id ajeno: `quote_not_found` (c.19205 ①,
  // decisión del fundador: un 404 no confirma que el cliente exista).
  const anterior = await db.quote.findFirst({
    where: { id, merchantId, customer: { merchantId } },
    select: SELECT_PARA_REVISION,
  }) as (Record<string, unknown> & {
    id: number; quoteNumber: number | null; revision: number;
    seriesYear?: number | null; createdAt?: Date | null;
  }) | null;

  if (!anterior) throw new RevisionNoCreable('quote_not_found', 'El presupuesto no existe.');

  // 🔴 SIN NÚMERO NO HAY GRUPO, y por tanto no hay «.1» del que ser la revisión. Es la misma
  // regla que `getQuoteDetailAdmin` aplica al leer: `quoteNumber` nulo no es una clave de grupo.
  if (anterior.quoteNumber == null) {
    throw new RevisionNoCreable(
      'quote_sin_numero',
      'Un presupuesto sin número no tiene una serie de la que ser revisión.',
    );
  }

  // SCRUM-1490 · EL GRUPO ES {negocio, AÑO de la serie, número}, y la revisión nueva GUARDA ese año:
  // no el del día en que se crea. La zona sólo decide el año de una fila anterior a la columna.
  const negocio = await db.merchant.findUnique({ where: { id: merchantId }, select: { timezone: true } });
  const anio = anioDeLaSerie(anterior, negocio);
  const hermanas = await db.quote.findMany({
    where: whereDelGrupo({ merchantId, quoteNumber: anterior.quoteNumber, anio }, negocio),
    select: { id: true, revision: true, signatureUrl: true },
    orderBy: { revision: 'asc' },
  });

  // La VIGENTE del grupo, con la regla del dominio —que LANZA ante un empate en vez de elegir.
  // `RevisionDePresupuesto` pide `numero` (el identificador SIN la revisión), no `quoteNumber`.
  const base = String(anterior.quoteNumber);
  const vigente = vigenteUnicaDe(hermanas.map((q) => ({
    numero: base, revision: q.revision, id: q.id,
  })));

  // Si la abierta no es la vigente, se revisa la VIGENTE: hay que releerla con todo su contenido.
  const origen = vigente.id === anterior.id
    ? anterior
    : (await db.quote.findFirst({
        where: { id: vigente.id, merchantId, customer: { merchantId } }, // SCRUM-1519d
        select: SELECT_PARA_REVISION,
      })) as (Record<string, unknown> & { revision: number }) | null;
  // SCRUM-1519d · la vigente con el cliente de otro negocio no se copia: mismo 404 que arriba.
  if (!origen) throw new RevisionNoCreable('quote_not_found', 'El presupuesto no existe.');

  // SCRUM-887 · UNA REVISIÓN DE UN C NO SE CREA (comentarios 15697 y 15698): HEREDARÍA el global
  // con varios tipos de IVA, que es justo lo que no se puede guardar ni facturar. Antes de escribir.
  if (tieneDescuentoGlobalConVariosIva(origen as { lines?: unknown; discountGlobalAmount?: unknown })) {
    throw new RevisionNoCreable(ERROR_DESCUENTO_GLOBAL_VARIOS_IVA, COPY_REVISAR_CON_DESCUENTO_GLOBAL_VARIOS_IVA);
  }

  const siguiente = Math.max(...hermanas.map((q) => q.revision)) + 1;
  return { base, vigente, origen, siguiente, anio };
}

/**
 * Crea una revisión NUEVA de un presupuesto. No toca la anterior: la revisión es otra fila.
 *
 * 🔴 EL NÚMERO SALE DEL GRUPO ENTERO, no de sumar uno a la que se está mirando. Con dos versiones
 * y el profesional revisando la `.0`, sumar uno daría `.1` — que ya existe — y el grupo tendría
 * dos filas con la misma revisión: «cuál está vigente» dejaría de tener respuesta. Lo rechaza
 * `nuevaRevisionDe` con `RevisionesAmbiguas`, y por eso aquí se calcula sobre el máximo del grupo.
 *
 * ⚠️ Y SE CREA SOBRE LA VIGENTE, no sobre la que el profesional tenga abierta. Revisar una versión
 * vieja y heredar SU contenido perdería lo que se cambió después sin decir nada.
 */
export async function crearRevisionDeQuote(merchantId: number, id: number) {
  // Las puertas, ANTES de abrir la transacción: un rechazo no escribe ni reserva nada (lo exige
  // `tests/scrum887c-caso-c-bloqueado.test.mjs`, que cuenta abrir una transacción como escritura).
  await decidirRevisionDe(prisma, merchantId, id);

  return prisma.$transaction(async (tx) => {
    // SCRUM-1150c · PRIMERA SENTENCIA, y se suelta sola al terminar la transacción.
    await tx.$executeRaw`SELECT pg_advisory_xact_lock(${REVISION_LOCK_NS}::int, ${merchantId}::int)`;

    // 🔴 Y SE DECIDE OTRA VEZ, YA DENTRO. Lo de arriba se leyó sin cerrojo y pudo quedarse viejo
    // mientras esperábamos: sólo esta lectura ve la revisión que acaba de confirmar el otro. Son
    // las mismas puertas sobre el grupo que de verdad se va a ampliar (como SCRUM-814 al facturar).
    const { base, vigente, origen, siguiente, anio } = await decidirRevisionDe(tx, merchantId, id);
    // SCRUM-1490: el año es el del GRUPO, ya resuelto (la vigente puede ser una fila vieja sin él).
    const datos = nuevaRevisionDe({ ...origen, seriesYear: anio } as any, siguiente);

    const creada = await tx.quote.create({
      data: revisionParaLaBase(datos) as any, // SCRUM-1188d: un `Json?` vacío se hereda vacío
      select: { id: true, quoteNumber: true, revision: true, status: true },
    });

    return {
      id: creada.id,
      revision: creada.revision,
      numero: numeroConRevision({ numero: base, revision: creada.revision }),
      numeroVisible: numeroVisibleDelPresupuesto(creada), // SCRUM-1444c
      status: creada.status,
      // De qué versión salió, para que la pantalla pueda decirlo sin adivinarlo.
      origenId: vigente.id,
    };
  });
}
