// src/lib/invoicing.ts
import { logoConTope, tamanoDelLogoEnDocumento } from '../core/documentos/tamanoDelLogo'; // SCRUM-1921
import { direccionDeLaFactura, direccionEnUnaLinea } from '../modules/invoicing/domain/direccionCongelada'; // SCRUM-1787d
import path from 'path';
import fs from 'fs';
import crypto from 'crypto';
import { PrismaClient } from '@prisma/client';
import { allocateInvoiceNumber } from '../modules/invoicing/domain/invoiceNumber.service';
import { recordAudit, sobreFiscal, flagsFiscalesDe, type ActorAudit } from '../modules/system/audit.service'; // SCRUM-207
import { isDemoMerchant, DEMO_WATERMARK } from '../modules/invoicing/domain/emission.service';
import { generateInvoicePdf } from './pdf';
import { invoicesDir } from '../core/storage/dirs';
import { applyVeriFactu } from '../modules/invoicing/domain/verifactu.service';
import { exigirDocumentoEmitible, FacturaSinSellarError, qrDelDocumento } from '../modules/invoicing/domain/portonDocumento'; // SCRUM-206 · SCRUM-1779d
// SCRUM-205: este fichero YA NO SELLA. Solo consulta el estado para decidir si puede
// producir documento; quien sella es `sellarTrasEmision`, en la emision.
import {
  puedeProducirDocumento,
  sellarTrasEmision,
  SELLADO_HECHO, SELLADO_NO_APLICA, // SCRUM-1779d
  ERROR_PDF_SIN_SELLAR,
} from '../modules/invoicing/domain/selladoEstado';
import { exigirLineasFacturables } from '../modules/invoicing/domain/lineasFacturables'; // SCRUM-246
import { lineasParaFacturar } from '../modules/invoicing/domain/invoiceLines.service'; import { lineasQueSuman } from '../modules/quotes/domain/apartados'; // SCRUM-887 · SCRUM-1786b (una línea: anclas fichero:línea)
import { exigirTiposDeIvaEmitibles } from '../core/validation/tiposIvaEmitibles'; // SCRUM-771
import { exigirCausaLineaEmitible } from '../core/validation/causaLineaEmitible'; import { exigirDestinatarioParaIsp } from '../modules/invoicing/domain/destinatarioIsp'; // SCRUM-1051 · 1051g (en una línea: la auditoría cita este fichero por número de línea, scrum525d)
import { crearFacturaEmitida } from '../modules/invoicing/domain/crearFacturaEmitida'; import { formasDePagoACongelar } from '../modules/invoicing/domain/formasDePagoACongelar'; // SCRUM-729 · SCRUM-1787s-bis (en una línea: scrum525d)
import { congelarDesdeFicha, clienteDelDocumento } from '../modules/invoicing/domain/clienteCongelado'; // SCRUM-729
import { congelarEmisor, emisorDelDocumento } from '../modules/invoicing/domain/emisorCongelado'; // SCRUM-665
import { tomarCerrojoDeSerie } from '../modules/jobs/domain/albaranIdempotencia'; // SCRUM-1304

/**
 * Asegura que el PDF de una factura existe en disco (genera bajo demanda si está
 * en PENDING_PDF o si el fichero se perdió — el fs de Railway es efímero) y
 * devuelve la ruta en disco + la URL pública. Reutilizado por "Abrir PDF"
 * (GET /admin/invoices/:id/pdf) y por el email de factura.
 */
export async function ensureInvoicePdf(
  invoiceId: number,
  prisma: PrismaClient,
): Promise<{ diskPath: string; pdfUrl: string; number: string }> {
  const inv = await prisma.invoice.findUnique({
    where: { id: invoiceId },
    include: { merchant: true, customer: true, rectifies: { select: { number: true } } },
  });
  if (!inv) throw new Error('invoice_not_found');
  if (!inv.merchant || !inv.customer) throw new Error('missing_relations');

  // ── SCRUM-205 · AQUÍ YA NO SE SELLA ──────────────────────────────────────────────────
  //
  // Antes, si la factura no tenía huella, esta función la sellaba de camino. Eso ponía el
  // punto de no retorno fiscal DENTRO de la generación del PDF — y uno de los llamadores de
  // esta función es `GET /recibo/:token/pdf`, que es PÚBLICO. El instante en que una factura
  // entraba en la cadena VeriFactu lo elegía el CLIENTE FINAL abriendo su documento.
  //
  // Ahora el sellado ocurre al EMITIR (`sellarTrasEmision`). Si llega aquí una factura sin
  // sellar, eso es un ERROR, no una oportunidad: se corta antes de generar nada.
  //
  // Y esto es también el fail-closed de SCRUM-206. Antes, un sellado fallido dejaba salir la
  // factura igual —con número, con PDF y con un QR NO fiscal— y solo quedaba una línea de log.
  // Un QR que no verifica nada, impreso en algo que parece una factura, es peor que no
  // entregar el documento: el cliente se lleva a casa la apariencia de garantía.
  if (!puedeProducirDocumento(inv.vfEstado)) {
    throw new Error(ERROR_PDF_SIN_SELLAR);
  }

  // SCRUM-72: fichero en storage/invoices con prefijo de merchant (la serie es única POR
  // merchant: sin prefijo, dos merchants con "2026-CF-001" se pisaban el PDF) y `pdfUrl`
  // apuntando al endpoint AUTENTICADO, no a un estático público.
  const fileName = `${inv.merchantId}-${inv.number}.pdf`;
  const diskPath = path.join(invoicesDir, fileName);
  const publicUrlPath = `/admin/invoices/${inv.id}/pdf`;

  // ── SCRUM-665e · EL PDF DE UNA EMITIDA SE GENERA UNA VEZ Y SE SIRVE SIEMPRE ÉSE ──────────
  //
  // GO c.21182 (opción A) y c.21191. Antes se regeneraba con el código y la plantilla de HOY
  // cada vez que el fichero no estaba en disco —casi siempre: el disco de Railway era efímero—,
  // y la copia conservada dejaba de ser la expedida (ROF 19.2 y 21.1, c.16647).
  //
  // Ahora: la primera generación guarda el fichero en `invoicesDir` (el volumen) y su sha256 en
  // `pdf_sha256`. Con huella, NUNCA se regenera: se comprueba el fichero contra ella y se sirve,
  // o se falla cerrado y en voz alta si falta o no cuadra. Regenerar ahí sería fabricar otra
  // copia y llamarla la original. Las emitidas antes de este cambio (huella NULL) se congelan
  // la primera vez que se piden (c.21191).
  return conCerrojoDePdf(inv.id, async () => {
    const congelado = await prisma.invoice.findUnique({
      where: { id: inv.id },
      select: { pdfSha256: true },
    });
    if (congelado?.pdfSha256) {
      exigirPdfCongelado(diskPath, congelado.pdfSha256);
      return { diskPath, pdfUrl: publicUrlPath, number: inv.number };
    }
    await generarYCongelar();
    return { diskPath, pdfUrl: publicUrlPath, number: inv.number };
  });

  async function generarYCongelar(): Promise<void> {
    if (!inv || !inv.merchant || !inv.customer) throw new Error('missing_relations');
    let qrData =
      inv.qrData && !String(inv.qrData).startsWith('PENDING')
        ? inv.qrData
        : `INV:${inv.number}|AMOUNT:${inv.total.toString()}|CUR:${inv.currency}`;
    // ── SCRUM-205 (resolución sobre SCRUM-206) ────────────────────────────────────────
    //
    // Aquí vivía el `catch` fail-closed de SCRUM-206: registraba `sellado_fallido` y
    // lanzaba `FacturaSinSellarError` para que no saliera documento sin huella. Se va con
    // el sellado, no se pierde: el intento de sellado deja de existir EN ESTE FICHERO
    // (tesis de SCRUM-205), así que ya no hay nada que pueda fallar aquí. Conservar el
    // `catch` habría dejado DOS sitios sellando, que es el defecto que se está desmontando.
    //
    // La garantía se mantiene en dos piezas, y las dos están vivas:
    //   · el fallo de sellado se registra y deja la factura `pendiente_de_sellado`, en
    //     `sellarTrasEmision` (selladoEstado.ts);
    //   · y de este fichero no sale documento sin permiso: `exigirDocumentoEmitible`.
    const vfHash = inv.vfHash ?? null;
    if (vfHash) qrData = inv.qrData && !String(inv.qrData).startsWith('PENDING') ? inv.qrData : qrData;

    // SCRUM-206 · PORTÓN, al borde de la salida y no al principio de la función: aquí la
    // garantía es local y se lee de un vistazo. Cubre además el caso que el `catch` no ve — una
    // factura que llega sin huella sin haberse intentado sellar en esta llamada.
    exigirDocumentoEmitible({ number: inv.number, vfHash, vfEstado: inv.vfEstado }, inv.merchant);

    const lines = Array.isArray(inv.lines) ? (inv.lines as any[]) : [];
    // SCRUM-665 · el emisor sale de la COLUMNA, no de la ficha viva — mismo criterio que el
    // cliente (SCRUM-729): `emisorDelDocumento` sólo cae a `inv.merchant` si la factura es
    // anterior al escritor (`merchantName` a NULL).
    const emisor = emisorDelDocumento(inv, {
      name: inv.merchant.name,
      legalName: inv.merchant.legalName,
      taxId: inv.merchant.taxId,
      address: inv.merchant.address,
      logoUrl: inv.merchant.logoUrl,
      phone: inv.merchant.whatsappPhone, // A2.4: emisor completo
      email: inv.merchant.email,
    });
    // `Merchant.name` es NOT NULL, así que esto no debería poder pasar; si pasa, es una fila
    // rota y el PDF tiene que fallar, no imprimir un emisor en blanco (mismo criterio que el
    // `throw` de `emisorDelDocumento` cuando no hay ni columna ni ficha).
    if (emisor.name == null) throw new Error('emisor_sin_nombre_al_generar_pdf');
    await generateInvoicePdf({
      number: inv.number,
      invoiceId: inv.id,          // SCRUM-72
      merchantId: inv.merchantId, // SCRUM-72
      // SCRUM-1921 · el tamaño del logo, según lo elegido ANTES de emitir esta factura; si no, normal (regla 29).
      merchant: { ...emisor, name: emisor.name, logoTamano: tamanoDelLogoEnDocumento(inv.merchant, inv.createdAt), logoConTope: logoConTope(inv.createdAt) },
      // SCRUM-577: se pasa `legalName`. Hasta hoy NO viajaba, asi que la factura no podia
      // imprimir la denominacion legal aunque el cliente la tuviera rellena.
      //
      // SCRUM-729 · y ahora sale de la COLUMNA, no de la ficha viva. Hasta hoy, corregir el
      // nombre de un cliente reescribia el PDF de sus facturas ya emitidas.
      // SCRUM-1787d · NIF (ya venía en el congelado) y dirección: de la COLUMNA, nunca de la ficha.
      customer: clienteDelDocumento(inv, inv.customer), customerAddress: direccionEnUnaLinea(direccionDeLaFactura(inv)) || null,
      currency: inv.currency,
      total: inv.total.toString(),
      qrData: qrDelDocumento({ number: inv.number, vfHash, vfEstado: inv.vfEstado }, inv.merchant, qrData), // SCRUM-1779d
      vfHash,
      createdAt: inv.createdAt,
      lines,
      type: inv.type,
      rectifiesNumber: inv.rectifies?.number ?? null,
      watermark: isDemoMerchant(inv.merchant) ? DEMO_WATERMARK : null,
      stageLabel: inv.stageLabel, // SCRUM-33
      zona: inv.merchant.timezone, // SCRUM-1470c: el día de la «Fecha:», el de su registro
      docFooterText: inv.docFooterText ?? null, // SCRUM-1787l: las Observaciones congeladas al emitir
      merchantCriterioCaja: inv.merchantCriterioCaja, dueDate: inv.dueDate, payMethods: inv.payMethods, // SCRUM-1240d y SCRUM-1787m: los CONGELADOS, nunca los vivos
    });
    // SCRUM-665e · la huella del fichero TAL COMO QUEDÓ EN DISCO, no la de un buffer: es lo
    // que se servirá y lo que se comprobará en cada lectura.
    const pdfSha256 = huellaDeFichero(diskPath);
    await prisma.invoice.update({ where: { id: invoiceId }, data: { pdfUrl: publicUrlPath, qrData, pdfSha256 } });
  }
}

// ── SCRUM-665e · piezas del PDF congelado ───────────────────────────────────────────────

/** El fichero congelado de una emitida no está en el volumen. Falla cerrado: no se regenera. */
export const ERROR_PDF_CONGELADO_SIN_FICHERO = 'pdf_congelado_sin_fichero';
/** El fichero está, pero su sha256 no es la huella guardada. Falla cerrado: no se sirve. */
export const ERROR_PDF_CONGELADO_ALTERADO = 'pdf_congelado_alterado';

export function huellaDeFichero(ruta: string): string {
  return crypto.createHash('sha256').update(fs.readFileSync(ruta)).digest('hex');
}

/** Lanza si el fichero congelado falta o no cuadra con su huella. No genera nada. */
export function exigirPdfCongelado(ruta: string, huella: string): void {
  if (!fs.existsSync(ruta)) {
    console.error(`[SCRUM-665e] PDF congelado SIN FICHERO: ${ruta}. No se regenera (regla 29).`);
    throw new Error(ERROR_PDF_CONGELADO_SIN_FICHERO);
  }
  if (huellaDeFichero(ruta) !== huella) {
    console.error(`[SCRUM-665e] PDF congelado ALTERADO: ${ruta} no cuadra con pdf_sha256.`);
    throw new Error(ERROR_PDF_CONGELADO_ALTERADO);
  }
}

// Dos primeras peticiones a la vez generarían dos veces el MISMO fichero y la segunda pisaría
// los bytes de la primera después de guardada su huella. El cerrojo es del proceso, y basta:
// un volumen de Railway no admite réplicas («Replicas cannot be used with volumes», c.21175),
// así que con el PDF en el volumen sólo hay un proceso escribiendo.
const cerrojosDePdf = new Map<number, Promise<unknown>>();
async function conCerrojoDePdf<T>(invoiceId: number, fn: () => Promise<T>): Promise<T> {
  const previo = cerrojosDePdf.get(invoiceId) ?? Promise.resolve();
  const turno = previo.catch(() => undefined).then(fn);
  const cola = turno.catch(() => undefined);
  cerrojosDePdf.set(invoiceId, cola);
  try {
    return await turno;
  } finally {
    if (cerrojosDePdf.get(invoiceId) === cola) cerrojosDePdf.delete(invoiceId);
  }
}

/**
 * SCRUM-74: token OPACO del recibo público (patrón `Albaran.firmaToken`, SCRUM-49).
 * `Charge.id` es autoincremental y NO debe usarse como identificador público
 * (IDOR/RGPD: cualquiera podía recorrer /recibo/1, /recibo/2… sin login). Generado
 * perezosamente la primera vez que se necesita un enlace (WhatsApp, email, redirect
 * de pago); estable en llamadas siguientes (mismo cobro → mismo token).
 */
export async function ensureChargeReceiptToken(
  chargeId: number,
  prisma: PrismaClient,
): Promise<string> {
  const charge = await prisma.charge.findUnique({
    where: { id: chargeId },
    select: { receiptToken: true },
  });
  if (!charge) throw new Error('charge_not_found');
  if (charge.receiptToken) return charge.receiptToken;

  const token = crypto.randomBytes(16).toString('hex');
  await prisma.charge.update({ where: { id: chargeId }, data: { receiptToken: token } });
  return token;
}

export async function ensureInvoiceForCharge(
  chargeId: number,
  prisma: PrismaClient,
  // SCRUM-207 · OPCIONAL a propósito: las 4 bocas de C6 (2 webhooks de PSP + 2 API
  // internas) pueden decir quién son; las que aún no lo hagan quedan como 'sistema',
  // que es la verdad — no un valor de relleno que aparente una atribución que no hay.
  actorC6?: ActorAudit,
) {
  const charge = await prisma.charge.findUnique({
    where: { id: chargeId },
    include: { customer: true, merchant: true, events: true },
  });

  if (!charge) throw new Error('charge_not_found');
  if (charge.status !== 'paid') throw new Error(`charge_not_paid:${charge.status}`);

  const ch: any = charge;

  async function ensurePdfAndEvent(inv: any, chargeParam: any) {
    const alreadyInvoiced = (chargeParam.events || []).some(
      (e: any) => e.type === 'invoiced' && e.payload?.invoice_id === inv.id,
    );

    // Aplicar VeriFactu si es merchant español con NIF — antes de generar PDF
    let qrData: string = inv.qrData && !String(inv.qrData).startsWith('PENDING')
      ? inv.qrData
      : `INV:${inv.number}|AMOUNT:${inv.total.toString()}|CUR:${inv.currency}|REF:${chargeParam.reference ?? ''}`;

    let vfHash: string | null = inv.vfHash ?? null;

    const merchant = await prisma.merchant.findUnique({ where: { id: inv.merchantId } });

    // ── SCRUM-205 (resolución sobre SCRUM-206) ────────────────────────────────────────
    //
    // Aquí vivía el `catch` fail-closed de SCRUM-206: registraba `sellado_fallido` y
    // lanzaba `FacturaSinSellarError` para que no saliera documento sin huella. Se va con
    // el sellado, no se pierde: el intento de sellado deja de existir EN ESTE FICHERO
    // (tesis de SCRUM-205), así que ya no hay nada que pueda fallar aquí. Conservar el
    // `catch` habría dejado DOS sitios sellando, que es el defecto que se está desmontando.
    //
    // La garantía se mantiene en dos piezas, y las dos están vivas:
    //   · el fallo de sellado se registra y deja la factura `pendiente_de_sellado`, en
    //     `sellarTrasEmision` (selladoEstado.ts);
    //   · y de este fichero no sale documento sin permiso: `exigirDocumentoEmitible`.
    // ── SCRUM-205/206 · ESTE ES EL MOMENTO DE LA EMISIÓN: aquí SÍ se sella ───────────────
    //
    // Es la única boca que quedaba con el sellado enterrado en el camino del PDF. Ahora pasa
    // por `sellarTrasEmision`, igual que el resto: cliente global, una a una, DESPUÉS del
    // commit que consumió el número (nunca dentro de la tx — bifurcaría la cadena).
    //
    // Y el fail-open de SCRUM-206 desaparece SIN un caso especial. Antes este `catch` escribía
    // literalmente «se omite» y dejaba salir la factura con número, con PDF y con un QR NO
    // fiscal. Ahora, si el sellado falla, la factura se queda `pendiente_de_sellado` —donde
    // nació— y en ese estado `ensureInvoicePdf` se niega a generar nada. El fallo deja de ser
    // «sigue adelante con un log» y pasa a ser «no hay documento hasta que se selle».
    //
    // ── SCRUM-1330 · PERO SÓLO SI NO ESTÁ YA SELLADA ─────────────────────────────────────────
    //
    // Por aquí pasa también la factura que YA existía: la segunda entrega del mismo cobro, o el
    // cobro que es el enlace de pago de una factura emitida hace un mes. Esa ya tuvo su momento
    // de emisión. Volver a meterla en `sellarTrasEmision` le reescribía el estado y volvía a
    // encolar su alta para la AEAT (y, antes de la guarda de `applyVeriFactu`, le pisaba la huella).
    //
    // Esta guarda mira la fila QUE TIENE EN LA MANO, que puede ser vieja: la entrega que leyó la
    // fila antes de que la otra la sellara entra igual. A ésa la para la guarda de dentro del
    // cerrojo, en `applyVeriFactu`. Hacen falta las dos.
    let vfEstado: string = inv.vfEstado; // SCRUM-1779d: el estado DESPUÉS de sellar, no el leído antes
    if (inv.vfEstado !== SELLADO_HECHO && inv.vfEstado !== SELLADO_NO_APLICA) { // SCRUM-1779d · c.22245 ①: emitida sin sello, se queda sin sello
      const resultadoSellado = await sellarTrasEmision(inv, merchant ?? {}, prisma);
      vfEstado = resultadoSellado.estado;
      if (resultadoSellado.estado === SELLADO_HECHO) {
        const releida = await prisma.invoice.findUnique({
          where: { id: inv.id },
          select: { vfHash: true, qrData: true },
        });
        vfHash = releida?.vfHash ?? vfHash;
        if (releida?.qrData && !String(releida.qrData).startsWith('PENDING')) qrData = releida.qrData;
      }
    }

    const needsPdf =
      !inv.pdfUrl ||
      inv.pdfUrl === 'PENDING_PDF' ||
      String(inv.pdfUrl).startsWith('PENDING');

    let updated = inv;

    // SCRUM-206 · PORTÓN. Va ANTES del `if (needsPdf)` a propósito: la rama `else` de abajo
    // también escribía `qrData` —el fallback casero— sobre una factura sin sellar.
    exigirDocumentoEmitible({ number: inv.number, vfHash, vfEstado }, merchant);

    if (needsPdf) {
      // SCRUM-665e · este era el SEGUNDO generador (c.21175 §1): llamaba a `generateInvoicePdf`
      // por su cuenta y no guardaba huella. Ahora pasa por el único que congela, así que la
      // factura cobrada sale de aquí con su PDF en el volumen y su `pdf_sha256`, al emitir y no
      // la primera vez que alguien lo abra. `ensureInvoicePdf` relee la fila (ya sellada) y
      // escribe `pdfUrl` y `qrData` él mismo.
      await ensureInvoicePdf(inv.id, prisma);
      updated = (await prisma.invoice.findUnique({ where: { id: inv.id } })) ?? inv;
    } else if (qrData !== inv.qrData) {
      updated = await prisma.invoice.update({ where: { id: inv.id }, data: { qrData } });
    }

    if (!alreadyInvoiced) {
      await prisma.event.create({
        data: {
          chargeId: chargeParam.id,
          type: 'invoiced',
          payload: { invoice_id: updated.id } as any,
        },
      });
    }

    return updated;
  }

  // 1) Evento 'invoiced' previo con invoice_id
  const prevInvEv = [...(ch.events || [])].reverse().find(
    (e: any) => e.type === 'invoiced' && e.payload?.invoice_id,
  );
  if (prevInvEv) {
    const existing = await prisma.invoice.findUnique({ where: { id: prevInvEv.payload.invoice_id as number } });
    if (existing) return ensurePdfAndEvent(existing, ch);
  }

  // 2) Quote ligado al charge → factura existente
  const quote = await prisma.quote.findFirst({ where: { chargeId: ch.id } });
  if (quote) {
    const existing = await prisma.invoice.findFirst({ where: { quoteId: quote.id } });
    if (existing) return ensurePdfAndEvent(existing, ch);
  }

  // 3) Nueva factura desde el charge — número de la serie anual del merchant

  // Líneas: desde el quote si existe; si no, línea única del charge
  const quoteLines = quote
    ? await prisma.quote.findUnique({ where: { id: quote.id }, select: { lines: true, discountGlobalAmount: true } })
    : null;
  // SCRUM-887 · dto de línea YA aplicado · SCRUM-1786b · sin cabeceras de apartado (títulos, no líneas).
  const lineasDelPresupuesto = quoteLines ? lineasQueSuman(lineasParaFacturar(quoteLines)) : [];
  const invoiceLines: any[] = lineasDelPresupuesto.length > 0
    ? lineasDelPresupuesto
    : [{ concept: ch.concept, qty: 1, price: Number(ch.amount), tax: 0 }];

  // SCRUM-246 · ANTES de pedir número. Este camino parecía a salvo por su fallback —si el
  // presupuesto no tiene líneas, fabrica una con el importe del cobro— pero ese fallback es
  // `price: Number(ch.amount)`: un cobro de 0 € produce una línea sin importe igual. No es
  // excepción, es el sexto camino.
  exigirLineasFacturables(invoiceLines);
  // SCRUM-771 · y que el tipo de IVA EXISTA. Mismo sitio y misma razón que la línea de
  // arriba: ANTES de pedir número, nunca después. Deriva de `invalidTipoIva`; aquí no
  // hay segunda lista de tipos. El emisor no lo comprueba, y no se toca (regla 38).
  exigirTiposDeIvaEmitibles(invoiceLines);
  // SCRUM-1051 · y que la CAUSA (si la línea trae una) esté en la lista activa. Mismo sitio,
  // misma razón: hoy ninguna línea de este camino trae `causa` (no hay UI que la escriba
  // todavía), así que este portón no rechaza nada hoy — es la barrera para el día que exista.
  exigirCausaLineaEmitible(invoiceLines);

  // SCRUM-729/665 · el congelado sale de la ficha que `ensureInvoiceForCharge` YA cargó con el
  // `Charge` (`include: { customer: true, merchant: true, … }`): aquí cuesta CERO viajes. Y va
  // fuera de la transacción por la misma razón que en el resto: dentro estaría dentro del
  // cerrojo de serie.
  if (!ch.customer) throw new Error('missing_customer_in_charge');
  if (!ch.merchant) throw new Error('missing_merchant_in_charge');
  // SCRUM-1051g · líneas S2: el cliente con NIF válido y EMPRESARIO (GO de regla 40, c.21750
  // punto 3). ANTES de la transacción que pide número, como los portones de arriba.
  exigirDestinatarioParaIsp(invoiceLines, ch.customer);
  const clienteCongelado = congelarDesdeFicha(ch.customer);
  const emisorCongelado = congelarEmisor({
    name: ch.merchant.name,
    legalName: ch.merchant.legalName,
    taxId: ch.merchant.taxId,
    address: ch.merchant.address,
    logoUrl: ch.merchant.logoUrl,
    phone: ch.merchant.whatsappPhone,
    email: ch.merchant.email,
  });

  const emision = await prisma.$transaction(async (tx) => {
    // ── SCRUM-1304 · UN COBRO, UNA FACTURA: EL CERROJO PRIMERO Y LA PREGUNTA DENTRO ──────────
    //
    // Las dos búsquedas de arriba no bastan. El evento `invoiced` se escribe AL FINAL, después del
    // sello y del PDF, así que si el PDF cae no se escribe; y por `Invoice.chargeId` no buscaba
    // nadie. Con eso un cobro emitía DOS facturas de tres maneras: dos entregas a la vez (el
    // retorno de `/recibo` y el aviso de la pasarela coinciden por diseño), una entrega repetida
    // tras un PDF caído, y el cobro que es el enlace de pago de una factura ya emitida
    // (`invoiceWhatsApp.service` escribe su `chargeId`).
    //
    // Va DENTRO de la transacción y detrás del cerrojo, no junto a las otras dos: fuera, dos
    // entregas preguntan a la vez, las dos oyen «no hay» y las dos crean. Mismo cerrojo y misma
    // forma que el recuento de tramos (SCRUM-814): `tomarCerrojoDeSerie` es el de la reserva de
    // número, re-entrante, que `allocateInvoiceNumber` vuelve a tomar más abajo.
    //
    // Y ANTES de pedir número: la entrega que encuentra la factura sale sin haber reservado nada,
    // así que no deja hueco en la serie.
    await tomarCerrojoDeSerie(tx, ch.merchantId);
    const yaEmitida = await tx.invoice.findFirst({
      where: { chargeId: ch.id, merchantId: ch.merchantId }, // regla 2: scoped
      orderBy: { id: 'asc' }, // si ya hubiera duplicadas de antes, siempre la misma: la primera
    });
    if (yaEmitida) return { factura: yaEmitida, nueva: false };

    const number = await allocateInvoiceNumber(tx, ch.merchantId, {
      camino: 'C6',
      // C6 tiene CUATRO bocas (2 webhooks de PSP + 2 API internas, SCRUM-200 §2.2) y
      // `ensureInvoiceForCharge` no sabe por cuál entró: distinguirlas exige propagar el
      // actor desde los 4 llamadores. Se registra lo que se sabe y NO se inventa el resto.
      actor: actorC6 ?? { tipo: 'sistema', ref: 'ensureInvoiceForCharge' },
    });
    const factura = await crearFacturaEmitida(tx, clienteCongelado, emisorCongelado, {
      // SCRUM-445 · EL VINCULO, ESCRITO. `Invoice.chargeId` existia y no lo escribia nadie, asi
      // que la pantalla de Cobros no tenia con que saber que este Charge y esta Invoice son EL
      // MISMO dinero: los pintaba dos veces. Toda la desduplicacion colgaba de que existiera un
      // `Event{invoiced}` y de que su payload pasara un filtro de tipo — un solo canal fragil.
      //
      // Se escribe AQUI porque es el unico punto donde el Charge produce la Invoice: aqui el
      // vinculo se SABE. Deducirlo despues seria inventarselo.
      //
      // ⚠️ Esto NO toca el dinero marcado a mano: una transferencia o un efectivo no pasan por
      // aqui —no crean `Charge`— asi que su factura sigue con `chargeId` nulo y SIGUE SALIENDO
      // en Cobros. Desduplicar no puede volver a esconder lo que la fase anterior saco a la luz.
      chargeId: ch.id,
      merchantId: ch.merchantId,
      customerId: ch.customerId ?? (() => { throw new Error('missing_customer_in_charge'); })(),
      quoteId: quote?.id ?? null, payMethods: formasDePagoACongelar({ cobro: ch, presupuesto: quote, merchant: ch.merchant, importe: Number(ch.amount), moneda: ch.currency.toUpperCase() }) ?? undefined, // SCRUM-1787s-bis (c.22401 ③, c.22404, c.22423: cobro > presupuesto > activas)
      number,
      type: 'F1',
      total: ch.amount.toString(),
      currency: ch.currency.toUpperCase(),
      lines: invoiceLines,
      // SCRUM-72: ya no se persiste una URL pública absoluta al crear. Nace PENDING y
      // `ensurePdfAndEvent` la fija al endpoint auth cuando genera el PDF.
      pdfUrl: 'PENDING_PDF',
      qrData: `INV:${number}|AMOUNT:${ch.amount.toString()}|CUR:${ch.currency}|REF:${ch.reference ?? ''}`,
    });
    return { factura, nueva: true };
  });

  // SCRUM-1304 · la entrega que NO emite lo DICE. Devuelve la factura que ya había y sigue como las
  // otras dos búsquedas, así que desde fuera no se distingue de una emisión: sin esta línea el
  // duplicado evitado no lo vería nadie. Es un aviso de consola, no un registro consultable.
  if (!emision.nueva) {
    console.error(`[invoicing] SCRUM-1304 el cobro ${ch.id} ya tenía la factura ${emision.factura.number}: no se emite otra`);
  }

  return ensurePdfAndEvent(emision.factura, ch);
}
