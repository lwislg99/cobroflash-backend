// src/modules/system/invoiceAdmin.ts
import { prisma } from '../../core/db/prisma';
import { originalesRectificadas } from '../billing/domain/rectificadaEntera'; // SCRUM-2190c
import { Prisma } from '@prisma/client';
import { tieneNumeroDeContacto } from '../../core/contacto/canalDeWhatsApp'; // SCRUM-2155
import { recalcJobCobradoForInvoice } from '../jobs/domain/job.service'; // SCRUM-28
// SCRUM-441: el conjunto cerrado de métodos se CONSUME desde su dueño. Aquí no se copia ni un valor.
import { campoPaidViaAlMarcar, esMetodoValido } from '../billing/domain/metodoDeCobro';
import { datosDeCobroPagado } from '../billing/domain/instanteDeCobro'; // SCRUM-1803
import { esFilaQueNoCasa } from '../billing/domain/estadoDelCobro'; // SCRUM-1303
import { apuntarCobroDeFactura, anularCobrosDeFactura } from '../billing/domain/cobrosDeFactura'; // SCRUM-1732
import { lineasQueSuman } from '../quotes/domain/apartados'; // SCRUM-1316l: las cabeceras no son una operación
import { tipoEnPorcentaje } from '../../core/utils/utils'; // SCRUM-1316l: el tipo en %, sin cuenta propia
import type { PaidVia } from '../billing/domain/paidVia'; // SCRUM-1316l
import { tagsParaPrisma } from './tagsDelCliente'; // SCRUM-595 (DOC-05): el MISMO mecanismo que CONT-07

// Listado para el BO (con filtros)
export async function listInvoicesAdmin(
  merchantId: number,
  status: string | 'all' = 'all',
  search?: string,
  dateFrom?: Date | null,
  dateTo?: Date | null,
  // SCRUM-1397 · el recorte de quien pregunta (`whereFacturasVisibles`). `null` = ve todo el
  // negocio, y entonces este `where` sale exactamente como salía.
  recorte: Prisma.InvoiceWhereInput | null = null,
) {
  /**
   * SCRUM-442 · EL LISTADO DE «FACTURAS» ENSEÑA SOLO FACTURAS.
   *
   * Facturas y justificantes viven en la MISMA tabla y se distinguen por `type`
   * (`invoicesAdmin.routes.ts:126` escribe `'F1'`, `:142` escribe `'JUST'`). Este `where` tenía
   * CUATRO criterios —merchant, estado, búsqueda, fechas— y `type` no estaba en ninguno, así que
   * los justificantes salían mezclados: **44 de 55 documentos en producción (10-ago-2026) no eran
   * facturas**. Cuatro de cada cinco.
   *
   * Un justificante de cobro **no es una factura** —vive fuera de toda serie fiscal, V0-0— y el
   * profesional los estaba contando como si lo fueran.
   *
   * ⚠️ ESTO CAMBIA QUÉ SE LISTA, JAMÁS QUÉ SE GUARDA (regla 29). Ni una fila se toca.
   *
   * 🔴 Y NO LOS ESCONDE: su sitio es **Cobros** (diseño §B4). Comprobado ANTES de excluirlos, que
   * era el suelo de este ticket: `cobros.service.ts` lista **la unión** de todo `Charge` MÁS toda
   * `Invoice` con `chargeId: null` —lo escriben `ensureInvoiceForCharge` y `sendInvoicePaymentRequest`;
   * las enlazadas salen por su `Charge`— y **no filtra por `type`**. Los 44 siguen alcanzables.
   *
   * Si Cobros listara solo `Charge`, excluirlos aquí los habría borrado del producto: un cobro por
   * transferencia o efectivo **no crea `Charge`** (SCRUM-441). Ese módulo ya lo dice con todas las
   * letras — «una pantalla que lista solo `Charge` no está incompleta: miente por omisión».
   */
  const where: Prisma.InvoiceWhereInput = { merchantId, type: { not: 'JUST' } };

  if (status && status !== 'all') {
    where.status = status;
    // SCRUM-2190c · la cifra del Inicio abre esta lista: las dos dejan fuera lo mismo.
    if (status === 'pending') where.id = { notIn: await originalesRectificadas([merchantId]) };
  }

  if (search) {
    where.OR = [
      { number: { contains: search, mode: 'insensitive' } },
      { customer: { name: { contains: search, mode: 'insensitive' } } },
      { customer: { phone: { contains: search, mode: 'insensitive' } } },
      { customer: { email: { contains: search, mode: 'insensitive' } } },
    ];
  }

  if (dateFrom || dateTo) {
    where.createdAt = {};
    if (dateFrom) (where.createdAt as any).gte = dateFrom;
    if (dateTo)   (where.createdAt as any).lte = dateTo;
  }

  // SCRUM-1397 · en `AND`, no en `OR`: el `OR` de arriba es el de la búsqueda, y mezclarlos
  // convertiría «las suyas» en «las suyas o las que casen con lo que busca».
  if (recorte) where.AND = [recorte];

  // ⚠️ SCRUM-595 (DOC-05) · ESTE `findMany` NO LLEVA `select`, y por eso `tags` sale sola.
  // Se deja dicho porque es lo CONTRARIO de lo que pasa en el presupuesto, donde la lista es una
  // proyeccion a mano y hubo que anadir la columna. Si alguien pone aqui un `select` explicito
  // algun dia, tiene que acordarse de `tags` — y de todo lo demas.
  return prisma.invoice.findMany({
    where,
    orderBy: { createdAt: 'desc' },
    include: {
      customer: { select: { id: true, name: true, phone: true, email: true } },
      quote: { select: { id: true } },
    },
  });
}

/**
 * SCRUM-595 (DOC-05) · LAS ETIQUETAS DE UNA FACTURA.
 *
 * ═══════════════════════════════════════════════════════════════════════════════════════════
 * 🔴 ESTO NO ES EDITAR UNA FACTURA EMITIDA (regla 29), Y LA DIFERENCIA NO ES SEMANTICA
 *
 * La regla 29 protege el DOCUMENTO: su numero, su total, sus lineas, su sello y su papel. Una
 * etiqueta no es ninguna de esas cosas — es como el profesional ORDENA sus facturas en su propio
 * panel, y no sale del documento por ningun lado. MEDIDO, no supuesto
 * (`tests/scrum595-etiquetas-del-documento.test.mjs`):
 *
 *   · la huella de VeriFactu es una lista CERRADA de ocho campos y sale IDENTICA con `tags`;
 *   · los parametros de `generateInvoicePdf` son lista blanca y `tags` no esta en ella;
 *   · `emitInvoice` no la nombra, porque una etiqueta NO se copia al emitir.
 *
 * Es la misma familia que `status`, `paidAt`, `paidVia` o `reminder7SentAt`: campos que se
 * escriben DESPUES de emitir sin tocar el documento. Si etiquetar fuera editar la factura,
 * marcarla como pagada tambien lo seria.
 *
 * 🔴 Y SE ESCRIBE **SOLO** `tags`. El `data` de este `updateMany` tiene un unico campo a
 * proposito: una funcion que aceptara un objeto de cambios seria la puerta por la que un dia
 * entra a esta tabla algo que si es el documento.
 * ═══════════════════════════════════════════════════════════════════════════════════════════
 *
 * Tenencia en el `WHERE` (regla 2), como el presupuesto. Devuelve las filas tocadas.
 */
export async function setInvoiceTags(merchantId: number, id: number, tags: unknown): Promise<number> {
  const valor = tagsParaPrisma(tags);
  if (valor === undefined) return 0;
  const r = await prisma.invoice.updateMany({ where: { id, merchantId }, data: { tags: valor } });
  return r.count;
}

// Detalle de una factura
export async function getInvoiceDetailAdmin(id: number, merchantId?: number) {
  // A21.3: scoping multi-tenant también en la LECTURA (regla 2)
  const invoice = await prisma.invoice.findFirst({
    where: { id, ...(merchantId != null ? { merchantId } : {}) },
    include: {
      merchant: true,
      customer: true,
      quote: true,
      rectifies:   { select: { id: true, number: true } }, // original (si esta es R1)
      rectifiedBy: { select: { id: true, number: true } }, // rectificativa emitida (si existe)
    },
  });
  if (!invoice) return null;

  // SCRUM-97: el objeto Merchant/Customer completo se colaba entero en la respuesta —
  // IBAN/CLABE, ids de Stripe, estado de suscripción, flags internos del merchant; el
  // portalToken del customer (la llave de SU portal público) — a CUALQUIER rol, incluido
  // Técnico (esta ruta no lleva requireRole). Mismo recorte que ya usa
  // getQuoteDetailAdmin (quoteAdmin.ts): allowlist explícita, nunca el objeto Prisma
  // crudo. Ningún consumidor actual (frontend/route) leía los campos recortados.
  return {
    ...invoice,
    merchant: {
      id: invoice.merchant.id,
      name: invoice.merchant.name,
      legalName: invoice.merchant.legalName,
      taxId: invoice.merchant.taxId,
      address: invoice.merchant.address,
      whatsappPhone: invoice.merchant.whatsappPhone,
      defaultCurrency: invoice.merchant.defaultCurrency,
      logoUrl: invoice.merchant.logoUrl,
    },
    customer: {
      id: invoice.customer.id,
      name: invoice.customer.name,
      phone: invoice.customer.phone,
      email: invoice.customer.email,
      // SCRUM-2155 · ¿hay algún número (móvil o fijo) al que mandar el WhatsApp? Solo la respuesta, como en
      // la ficha del presupuesto (SCRUM-1166): con `phone` a secas, un cliente con móvil salía sin teléfono.
      tieneNumeroDeContacto: tieneNumeroDeContacto(invoice.customer),
      notes: invoice.customer.notes,
    },
  };
}

// Cambiar estado (pending/paid/expired) manteniendo paidAt coherente.
// A21.3: SIEMPRE con merchantId (regla 2 multi-tenant — un id ajeno = null) y
// "deshacer pago" (→pending) SOLO pre-SIF: justificantes (J-…) o tipo JUST;
// una factura F1 real jamás se des-paga a mano — para eso está la R1 (regla 29).
export class UnpayNotAllowedError extends Error {}

/**
 * SCRUM-153 / SCRUM-496 · EL ESTADO DEL QUE NO SE SALE, con nombre y en UN solo sitio.
 *
 * La Parte L declara `pending -> annulled` y **no declara ninguna transicion que salga de
 * `annulled`**. Vivia como literal suelto dentro de la guarda de abajo, asi que la puerta masiva no
 * podia reutilizarlo sin copiarlo — y copiarlo es como dos puertas acaban discrepando sobre el
 * mismo documento.
 */
export const ESTADO_ANULADA = 'annulled';

/**
 * Estados desde los que un marcado MASIVO no puede llevar a `paid`.
 *
 * `paid` porque ya lo esta; `annulled` porque **no se sale de ahi**. Es el conjunto que el `where`
 * del lote consume: la regla vive aqui, al lado de la guarda de una sola factura, y no en el filtro
 * de una consulta donde nadie la lee.
 */
export const NO_SE_MARCAN_PAGADAS_EN_LOTE = ['paid', ESTADO_ANULADA] as const;

/**
 * SCRUM-502 · ¿Puede una PASARELA marcar cobrado este documento?
 *
 * Lo unico que se prohibe aqui es la ANULADA, y por eso no reusa
 * `NO_SE_MARCAN_PAGADAS_EN_LOTE`: ese conjunto excluye tambien `paid`, y para una pasarela volver a
 * escribir `paid` sobre una ya pagada es IDEMPOTENTE y pasa de verdad —los webhooks se reintentan—.
 * Excluirla cambiaria el comportamiento del cobro, y el GO era solo la guarda de anulada.
 *
 * PURA a proposito: se ejercita con filas de verdad, sin base de datos ni webhook, que es la unica
 * forma de que el rojo hable del HECHO y no de la forma del `where`.
 *
 * 🔴 Las tres puertas de pasarela llamaban a `update` sin mirar el estado. La diferencia con
 * `bulk-paid` no es de grado: alli alguien pulsa un boton, aqui **se dispara solo** con lo que
 * llegue por la red. Y el enlace sobrevive a la anulacion — anular escribe SOLO `status`
 * (`invoicesAdmin.routes.ts`), asi que `chargeId` y `quoteId` siguen apuntando.
 */
export function puedeCobrarPorPasarela(documento: { status: string }): boolean {
  return documento.status !== ESTADO_ANULADA;
}

/**
 * SCRUM-1316l · T3, FIRMADO por el fundador en SCRUM-1316 c.22438 (regla 39). Lo dice el servidor
 * al marcar cobrada sin medio una factura con alguna línea al 10 %, de una en una y en lote.
 */
export const COPY_METODO_OBLIGATORIO_IVA_10 = 'Elige cómo lo has cobrado: en esta factura hay IVA al 10 %.';

/** SCRUM-1316l · marcar cobrada sin medio una factura con línea al 10 %. La ruta lo da como 422. */
export class MetodoDeCobroObligatorioError extends Error {}

/**
 * SCRUM-1803 (decisión del fundador SCRUM-1800 c.22496 ③) · MARCAR PAGADA A MANO UNA FACTURA CIERRA
 * SU COBRO PENDIENTE. Solo el vínculo DIRECTO (`Invoice.chargeId`; `Quote.chargeId` queda pendiente
 * del fundador, SCRUM-1803 c.22499). Con la función de la casa (`datosDeCobroPagado`: estado, fecha y
 * evento `paid` en un solo instante), nunca `status/paidAt` a mano.
 *
 * El `status: 'pending'` va en el `where`: un cobro ya `paid`, `cancelled` o `expired` no casa (P2025)
 * y se queda como estaba, sin leerlo antes. `method` solo se escribe si el profesional lo declaró y
 * el conjunto cerrado lo reconoce; si no, se conserva el del cobro. Devuelve si cerró alguno.
 */
export async function cerrarCobroDeFacturaPagada(
  merchantId: number,
  chargeId: number | null | undefined,
  fecha: Date,
  metodo: string | null,
  payload: Record<string, unknown>,
): Promise<boolean> {
  if (chargeId == null) return false;
  try {
    await prisma.charge.update({
      where: { id: chargeId, merchantId, status: 'pending' },
      data: {
        ...datosDeCobroPagado(fecha, payload),
        ...(metodo && esMetodoValido(metodo) ? { method: metodo } : {}),
      },
    });
    return true;
  } catch (e) {
    if (esFilaQueNoCasa(e)) return false;
    throw e;
  }
}

/**
 * SCRUM-1803b · ¿Este evento `paid` lo escribió el marcado manual de ESTA factura? Es la marca que
 * deja `cerrarCobroDeFacturaPagada` desde SCRUM-1803 (`origen` + `invoiceId`). Una pasarela guarda
 * otro payload (el cuerpo del webhook, `mp_payment_id`…), y el aviso de pago interno (`invoice.routes.ts`) deja su propio
 * `origen`: ninguno de los dos casa. PURA.
 */
export function esPagoDelMarcadoManual(payload: unknown, invoiceId: number): boolean {
  const p = payload as { origen?: unknown; invoiceId?: unknown } | null | undefined;
  return p?.origen === 'marcar_pagado_manual' && p?.invoiceId === invoiceId;
}

/**
 * SCRUM-1803b (decisión del fundador SCRUM-1803 c.22506 c) · DESHACER EL PAGO DE UN JUSTIFICANTE
 * REABRE SU COBRO, pero solo el que el marcado manual de ESE justificante había cerrado: vuelve a
 * `pending`, `paidAt` null y un evento `unpaid` (el nombre lo firma c.22506 c; antes no existía).
 *
 * Se mira CADA evento `paid` del cobro: si alguno no es del marcado manual de esta factura (una
 * pasarela, el aviso de pago interno, otra factura), el cobro no se toca: el dinero de una pasarela no
 * se des-cobra a mano. Lo leído va al `where` (`status: 'paid'` y «ningún evento `paid` fuera de los
 * que he leído»): si entre la lectura y la escritura entra otro pago, la fila no casa (P2025) y no se
 * escribe nada. Devuelve si reabrió alguno.
 */
export async function reabrirCobroDeJustificanteDespagado(
  merchantId: number,
  chargeId: number | null | undefined,
  invoiceId: number,
): Promise<boolean> {
  if (chargeId == null) return false;
  const cobro = await prisma.charge.findFirst({
    where: { id: chargeId, merchantId, status: 'paid' },
    include: { events: { where: { type: 'paid' } } },
  });
  const pagos = cobro?.events ?? [];
  if (!pagos.length || !pagos.every((e) => esPagoDelMarcadoManual(e.payload, invoiceId))) return false;
  try {
    await prisma.charge.update({
      where: {
        id: chargeId, merchantId, status: 'paid',
        events: { none: { type: 'paid', id: { notIn: pagos.map((e) => e.id) } } },
      },
      data: {
        status: 'pending',
        paidAt: null,
        events: { create: { type: 'unpaid', payload: { origen: 'deshacer_pago', invoiceId } } },
      },
    });
    return true;
  } catch (e) {
    if (esFilaQueNoCasa(e)) return false;
    throw e;
  }
}

/**
 * SCRUM-1316l · ¿Lleva esta factura ALGUNA línea al 10 % de IVA? PURA: se prueba con filas de verdad.
 *
 * Las líneas guardan `tax` como FRACCIÓN (0.10 = 10 %, `vat.service.ts`). Se compara en porcentaje
 * con `tipoEnPorcentaje` (la de la casa: dos decimales) para que el 0.1 de coma flotante no se
 * escape. Solo LEE el tipo de cada línea: no deriva IVA (SCRUM-627b). Las cabeceras de apartado no cuentan (`lineasQueSuman`): no son una
 * operación. Sin líneas legibles, `false`: la factura sigue el camino de siempre.
 */
export function llevaLineaAlDiez(lines: unknown): boolean {
  if (!Array.isArray(lines)) return false;
  return lineasQueSuman(lines as Record<string, unknown>[]).some((l) => {
    const t = Number((l as { tax?: unknown }).tax);
    return Number.isFinite(t) && tipoEnPorcentaje(t) === 10;
  });
}

/**
 * SCRUM-1316l · Los medios con los que, si la factura lleva una línea al 10 %, la ficha enseña T4
 * (aviso, no bloqueo; c.22438). Vive en el SERVIDOR y viaja en el detalle de la factura: el
 * navegador no escribe valores del conjunto cerrado (regla 22; lo vigila `scrum441`). Tipado
 * contra `PaidVia`: un valor que salga del conjunto no compila.
 */
export const METODOS_CON_AVISO_IVA_10: readonly PaidVia[] = ['cash'];

/**
 * ¿Puede este documento pasar a `paid` por el marcado masivo? PURA: se prueba con filas de verdad,
 * sin base de datos, que es la unica forma de que el rojo hable del HECHO y no de la forma del
 * filtro. Un test atado a `notIn` seguiria verde si alguien cambiara el filtro por otro equivalente
 * y roto.
 */
export function puedeMarcarsePagadaEnLote(documento: { status: string }): boolean {
  return !(NO_SE_MARCAN_PAGADAS_EN_LOTE as readonly string[]).includes(documento.status);
}

export async function updateInvoiceStatusAdmin(
  id: number,
  status: string,
  merchantId?: number,
  /**
   * CÓMO dice el profesional que entró el dinero, al marcarla a mano. **Opcional a propósito**:
   * sin él, esta función se comporta EXACTAMENTE como antes — marcar cobrada sin indicar método
   * sigue funcionando igual, y esa es la mitad del contrato de este cambio.
   *
   * 🔴 Solo se escribe lo que el profesional declara EN ESE MOMENTO. Nunca se deduce, nunca se
   * copia de `Charge.method`, y las filas históricas no se tocan.
   */
  paidVia?: unknown,
  /**
   * SCRUM-1609 · CUÁNDO dice el profesional que entró el dinero, ya RESUELTA por la ruta con
   * `resolverFechaDeCobro` (la misma del lote, SCRUM-397). **Opcional a propósito**: sin ella,
   * `paidAt` es el instante del marcado, como siempre. Solo cuenta al pasar a `paid` y si la factura
   * no tenía ya fecha de cobro: el primer cobro escrito no se sobrescribe por esta puerta.
   */
  fechaDeCobro?: Date,
  /** SCRUM-1303 · INTERNO: `true` en la única relectura tras perder la carrera. No lo pases. */
  yaSeReleyo = false,
) {
  const existing = await prisma.invoice.findFirst({
    where: { id, ...(merchantId != null ? { merchantId } : {}) },
  });
  if (!existing) return null;

  // SCRUM-153 · UNA FACTURA ANULADA NO VUELVE. Encontrado al pintar el estado `annulled` en las
  // vistas: no había ninguna guarda sobre el estado ORIGEN, así que un `PATCH status:'paid'`
  // sobre una anulada la resucitaba como pagada — un documento fiscal dado de baja ante la AEAT
  // (con su registro de anulación sellado y encadenado) reapareciendo como cobrado, y sin que
  // nada lo delatara.
  //
  // No es una regla nueva: la Parte L declara `pending → annulled` y **no declara ninguna
  // transición que salga de `annulled`**. Esto solo hace cumplir lo que ya estaba escrito
  // (regla 27: los estados son cerrados; lo que no está declarado no existe).
  //
  // Va ANTES de la guarda de des-pagar porque es más fuerte: aquella depende del tipo de
  // documento, esta no admite excepción — ni siquiera para un justificante `J-`, porque anular
  // un justificante también deja su registro.
  // ⚠️ EL LITERAL SE QUEDA AQUI A PROPOSITO. El guard de SCRUM-153
  // (`scrum153b-annulled-vistas`) comprueba esta linea POR SU TEXTO, y es de otro carril (regla 9):
  // cambiarla por la constante lo puso en rojo sin que el HECHO cambiara ni un apice. Que el
  // literal y `ESTADO_ANULADA` no puedan separarse lo garantiza un test de SCRUM-496, que compara
  // los dos — asi la fuente sigue siendo una sola sin romper el guard ajeno.
  if (existing.status === 'annulled' && status !== 'annulled') {
    throw new UnpayNotAllowedError(
      'Esta factura está ANULADA y su anulación ya está registrada: no puede volver a otro ' +
        'estado. Si la operación existió y hay que cobrarla, emite una factura nueva.',
    );
  }

  if (status === 'pending' && existing.status === 'paid') {
    const isReceipt = existing.type === 'JUST' || /^J-/i.test(existing.number || '');
    if (!isReceipt) {
      throw new UnpayNotAllowedError(
        'Una factura emitida no se des-paga: emite una rectificativa (R1).',
      );
    }
  }

  // Idempotencia: si ya está en ese estado, devolver sin tocar (ni re-auditar)
  if (existing.status === status) return { ...existing, __unchanged: true } as any;

  let paidAt = existing.paidAt;

  if (status === 'paid' && !existing.paidAt) {
    paidAt = fechaDeCobro ?? new Date();
  } else if (status === 'pending') {
    paidAt = null;
  }
  // para 'expired' dejamos paidAt como esté

  // SCRUM-441 · EL MÉTODO SIGUE A `paidAt`, y no se inventa.
  //
  // · Se escribe SOLO al pasar a `paid` y SOLO si el profesional lo declaró aquí y ahora. Si no
  //   dijo nada, el campo NO se toca: marcar cobrada sin indicar método funciona exactamente igual
  //   que siempre, y un `undefined` en `data` de Prisma es «no toques esta columna».
  // · Al deshacer el pago se BORRA, en el mismo gesto en que `paidAt` se pone a `null`: si ya no
  //   está cobrada, «cómo se cobró» dejó de ser cierto. No es política nueva — es la que ya tiene
  //   la fecha, aplicada al campo que la acompaña.
  // · Un valor que el conjunto cerrado no reconoce se descarta y la columna se queda como estaba.
  //   Fallar cerrado: escribir basura en la pantalla del dinero es peor que no escribir nada.
  // La decisión vive en el dominio del método y es PURA, así que se prueba entera sin base de
  // datos. Un objeto VACÍO significa «no toques la columna», que es el caso de siempre.
  const campoMetodo = campoPaidViaAlMarcar(status, paidVia);

  // SCRUM-1316l · CON UNA LÍNEA AL 10 %, «CÓMO LO HAS COBRADO» DEJA DE SER OPCIONAL. Decisión del
  // fundador en SCRUM-1316 c.22438 (opción a): solo en esas facturas; el resto sigue como arriba.
  // Va DESPUÉS de `campoPaidViaAlMarcar` a propósito: un valor que el conjunto cerrado no reconoce
  // se descarta allí, y aquí cuenta como «no lo dijo». Se lanza antes de escribir nada.
  if (status === 'paid' && llevaLineaAlDiez(existing.lines) && !(campoMetodo as { paidVia?: string }).paidVia) {
    throw new MetodoDeCobroObligatorioError(COPY_METODO_OBLIGATORIO_IVA_10);
  }

  // 🔴 SCRUM-1303 · EL ESTADO LEÍDO VA DENTRO DEL `where`. Las guardas de arriba miran `existing`,
  // leída al entrar, y entre esa lectura y esta escritura cabe otra petición: una anulación que
  // entra en medio dejaba la factura `paid` encima de su registro de anulación. Si la fila ya no
  // está en el estado que se leyó, Prisma no la encuentra (P2025) y aquí no se escribe nada: se
  // vuelve a leer UNA vez y las MISMAS guardas deciden con la fila fresca —así, «anulada en medio»
  // contesta el texto que ya tiene SCRUM-153—. Un segundo cambio en medio sale como error.
  let updated;
  try {
    updated = await prisma.invoice.update({
      where: { id, status: existing.status },
      data: {
        status,
        paidAt,
        ...campoMetodo,
      },
    });
  } catch (e) {
    if (!esFilaQueNoCasa(e) || yaSeReleyo) throw e;
    return updateInvoiceStatusAdmin(id, status, merchantId, paidVia, fechaDeCobro, true);
  }
  // SCRUM-1732 (opción A; cruce J2→J1 autorizado por el orquestador J, 16-nov) · LO QUE ENTRÓ,
  // en `invoice_payments`. Al pasar a `paid`, una fila por el total (el marcado a mano no admite
  // todavía un importe parcial: su campo es UI aparte). Con el `chargeId` de la factura, para que
  // un aviso de pago que llegue después choque con el único y no cuente dos veces. Al des-pagar
  // (solo un justificante llega aquí), las filas vivas se anulan con su fila de anulación.
  try {
    if (status === 'paid' && existing.status !== 'paid' && updated.paidAt) {
      await apuntarCobroDeFactura(prisma, {
        merchantId: updated.merchantId, invoiceId: updated.id, chargeId: updated.chargeId ?? null,
        importe: Number(updated.total), fechaCobro: updated.paidAt,
        fechaOrigen: fechaDeCobro ? 'declarada' : 'marcado',
        metodo: (campoMetodo as { paidVia?: string }).paidVia ?? null, tipo: 'cobro',
      });
    } else if (status === 'pending' && existing.status === 'paid') {
      await anularCobrosDeFactura(prisma, updated.merchantId, updated.id, new Date());
    }
  } catch (e) {
    console.error('[invoiceAdmin] SCRUM-1732 no se pudo apuntar el cobro:', (e as any)?.message || 'error desconocido');
  }
  // SCRUM-1803 · su cobro `pending` se cierra con la MISMA fecha y el medio declarado (si lo hubo).
  if (status === 'paid' && existing.status !== 'paid' && updated.paidAt) {
    await cerrarCobroDeFacturaPagada(
      updated.merchantId, updated.chargeId, updated.paidAt,
      (campoMetodo as { paidVia?: string }).paidVia ?? null, { origen: 'marcar_pagado_manual', via: 'status', invoiceId: updated.id },
    ).catch((e) => console.error('[invoiceAdmin] SCRUM-1803 no se pudo cerrar el cobro:', (e as any)?.message || 'error desconocido'));
  }
  // SCRUM-1803b · des-pagar (solo un justificante llega aquí) reabre el cobro que su marcado manual cerró.
  if (status === 'pending' && existing.status === 'paid') {
    await reabrirCobroDeJustificanteDespagado(updated.merchantId, updated.chargeId, updated.id)
      .catch((e) => console.error('[invoiceAdmin] SCRUM-1803b no se pudo reabrir el cobro:', (e as any)?.message || 'error desconocido'));
  }
  // SCRUM-28 (COBROS-2): el cobro MANUAL (Bizum/transferencia) también materializa
  // Job.totalCobrado. Reutiliza el núcleo de SCRUM-13 (suma Invoices paid, idempotente).
  // Fire-and-forget: un fallo aquí JAMÁS rompe el marcar-pagado (marca paid, permisos y
  // audit quedan intactos). Sin await, con .catch() como en los webhooks.
  recalcJobCobradoForInvoice(existing.id).catch((e) =>
    console.error('[invoiceAdmin] SCRUM-28 recalc totalCobrado:', e?.message || e),
  );
  return updated;
}
