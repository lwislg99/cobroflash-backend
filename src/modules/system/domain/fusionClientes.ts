// src/modules/system/domain/fusionClientes.ts — SCRUM-1057 (CRM-16)
//
// FUSIONAR DOS CLIENTES DUPLICADOS EN UNO, también si ya tienen facturas EMITIDAS. Operación
// DESTRUCTIVA (GO del fundador, 22-sep-2026: «doy el GO para el 1057», citado en el ticket) —
// borra de verdad el cliente fusionado. Depende de SCRUM-1031 (que `/duplicados` funcione),
// arreglado en este mismo PR (ver `scrum1057-duplicados-antes-de-id.test.mjs`).
//
// ─────────────────────────────────────────────────────────────────────────────────────────
// LAS FACTURAS EMITIDAS: SE CAMBIA EL ENLACE, NUNCA EL DOCUMENTO (SCRUM-1058d, opción A)
//
// `Invoice.customerId` tiene clave ajena REAL a `customers` (`schema.prisma`): sin reasignarla,
// Postgres RECHAZARÍA el `DELETE` del fusionado. Reasignarla NO es editar la factura (decisión del
// fundador, SCRUM-1058 c.20474): el documento guarda su propio nombre y NIF, las cinco columnas de
// `clienteCongelado.ts`, y ni el número, ni la huella, ni los libros leen la ficha del cliente.
// Por eso la escritura nombra `customerId` y NINGUNA otra columna (regla 29).
//
// Lo que sí bloquea (criterio de c.20493): una factura del cliente que DESAPARECE con
// `customerName IS NULL`. Es anterior al congelado, su documento se regenera leyendo la ficha, y con
// otro cliente detrás saldría con otro destinatario. Las cinco columnas se guardan juntas, así que
// NULL es la frontera: la factura a un particular sin NIF está congelada y no bloquea. Las del
// cliente que se queda no se mueven, y tampoco bloquean.
//
// ─────────────────────────────────────────────────────────────────────────────────────────
// EL CENSO DE QUÉ SE MUEVE, Y POR QUÉ ESTAS DOCE Y NO SOLO LAS TRES DEL TICKET
//
// El ticket nombra «presupuestos, trabajos, notas, etiquetas». Medido contra el schema completo,
// hay OTRAS tablas con `customerId` que quedarían apuntando a una fila borrada si no se
// tocan — un defecto MUDO, exactamente el que esta casa persigue en cada censo:
//
//   CON FK REAL (Postgres rechazaría el `DELETE` si no se mueven primero):
//     Quote · Charge · QuoteRequest · CustomerEvent (las notas)
//     CustomerSite (direcciones de obra, SCRUM-1014) — se añadió en SCRUM-1291: faltaba, y con
//     su FK RESTRICT la fusión daba 500 en cada reintento
//     Equipment (SCRUM-914) · Invoice (SCRUM-1058d, arriba)
//   SIN FK (Postgres NO protestaría — el defecto sería silencioso):
//     Job · ParteTrabajo · WhatsAppMessage · EmailMessage · MaintenancePlan
//   SIN `customerId` (un censo por esa columna no lo ve): los documentos del cliente, en
//     `attachments` con `entityType: 'customer'` (SCRUM-1005b) — se añadió en SCRUM-1775
//
// Las doce se reasignan.
// Aparte, `Customer.companyId` de OTROS clientes que apuntaran al
// fusionado como su empresa, se desvincula con `desvincularYBorrar` — la MISMA función que ya usa
// `deleteCustomer`, no una segunda copia de esa decisión.
//
// ─────────────────────────────────────────────────────────────────────────────────────────
// LA DECISIÓN DE RECHAZAR ES PURA; MOVER DOCE TABLAS NO PUEDE SERLO
//
// `decidirRechazoFusion` no toca la base: se prueba sin Postgres. `fusionarClientes` sí, porque
// una transacción sobre doce tablas reales no se puede fingir sin fabricar el propio defecto que
// se quiere vigilar (un doble que no reproduce el FK real dejaría pasar exactamente el caso que
// esto existe para impedir). Su prueba vive en Postgres de verdad
// (`scrum1057b-fusion-clientes-postgres.test.mjs`).
import { prisma } from '../../../core/db/prisma';
import { desvincularYBorrar } from '../customerAdmin';
import { tagsDe, normalizarTags, tagsParaPrisma } from '../tagsDelCliente';
import { normalizarNif } from '../../../core/validation/nifEspanol';
import { reasignarClienteEnFusion } from '../../messaging/domain/registroDeEnvios';

export type MotivoRechazoFusion = 'mismo_cliente' | 'cliente_no_encontrado' | 'factura_sin_congelar';

/**
 * ¿Se puede intentar la fusión? PURA: no consulta ni escribe. Recibe ya resueltos los tres hechos
 * que dependen de la base (existencia de los dos clientes y si al que desaparece le queda alguna
 * factura sin congelar).
 *
 * 🔴 SCRUM-411 · NO SE EXPORTA. Su único consumidor real está DENTRO de este fichero
 * (`previsualizarFusion` y `fusionarClientes`); exportarla solo para que un test la llamara
 * directo era un `export` que no le servía a nadie más — el trinquete de huérfanos lo cazó y
 * tenía razón. Se mide por la SUPERFICIE PÚBLICA, en `scrum1057b-fusion-clientes-postgres.test.mjs`
 * (mismo-cliente, no-encontrado y factura-sin-congelar, los tres contra base real).
 */
function decidirRechazoFusion(datos: {
  principalId: number;
  fusionadoId: number;
  principalExiste: boolean;
  fusionadoExiste: boolean;
  facturasSinCongelar: number;
}): MotivoRechazoFusion | null {
  if (datos.principalId === datos.fusionadoId) return 'mismo_cliente';
  if (!datos.principalExiste || !datos.fusionadoExiste) return 'cliente_no_encontrado';
  if (datos.facturasSinCongelar > 0) return 'factura_sin_congelar';
  return null;
}

export interface DatosParaFusion {
  id: number;
  name: string;
  taxId: string | null;
  tags: unknown;
}

/**
 * Lo que verá la pantalla ANTES de confirmar (aceptación 2 del ticket): qué se conserva (el
 * principal, tal cual) y qué se movería, SIN escribir nada.
 */
export interface PrevisualizacionFusion {
  bloqueada: MotivoRechazoFusion | null;
  principal: DatosParaFusion | null;
  fusionado: DatosParaFusion | null;
  quotesAMover: number;
  jobsAMover: number;
  notasAMover: number;
  etiquetasResultantes: string[] | null;
  /** Aviso, NUNCA bloqueo (el ticket lo pide explícito: «NIF distintos → avisar»). */
  nifDistintos: boolean;
}

const SELECT_FUSION = { id: true, name: true, taxId: true, tags: true } as const;

export async function previsualizarFusion(
  merchantId: number,
  principalId: number,
  fusionadoId: number,
): Promise<PrevisualizacionFusion> {
  const [principal, fusionado] = await Promise.all([
    prisma.customer.findFirst({ where: { id: principalId, merchantId }, select: SELECT_FUSION }),
    prisma.customer.findFirst({ where: { id: fusionadoId, merchantId }, select: SELECT_FUSION }),
  ]);
  const facturasSinCongelar = (!principal || !fusionado) ? 0 : await prisma.invoice.count({
    where: { merchantId, customerId: fusionadoId, customerName: null },
  });
  const bloqueada = decidirRechazoFusion({
    principalId, fusionadoId,
    principalExiste: !!principal, fusionadoExiste: !!fusionado,
    facturasSinCongelar,
  });

  if (bloqueada || !principal || !fusionado) {
    return {
      bloqueada, principal: principal ?? null, fusionado: fusionado ?? null,
      quotesAMover: 0, jobsAMover: 0, notasAMover: 0, etiquetasResultantes: null, nifDistintos: false,
    };
  }

  const [quotesAMover, jobsAMover, notasAMover] = await Promise.all([
    prisma.quote.count({ where: { merchantId, customerId: fusionadoId } }),
    prisma.job.count({ where: { merchantId, customerId: fusionadoId } }),
    prisma.customerEvent.count({ where: { merchantId, customerId: fusionadoId } }),
  ]);
  const etiquetasResultantes = normalizarTags([...tagsDe(principal), ...tagsDe(fusionado)]) ?? null;
  const nifDistintos = !!(principal.taxId && fusionado.taxId
    && normalizarNif(principal.taxId) !== normalizarNif(fusionado.taxId));

  return { bloqueada: null, principal, fusionado, quotesAMover, jobsAMover, notasAMover, etiquetasResultantes, nifDistintos };
}

export interface ResultadoFusion {
  principalId: number;
  fusionadoId: number;
  quotesMovidos: number;
  jobsMovidos: number;
  notasMovidas: number;
  nifDistintos: boolean;
}

/**
 * SCRUM-1775 · los documentos del fusionado pasan al principal. Uno repetido en los dos se queda
 * dos veces (deduplicar sería borrar), y el tope por cliente sólo se mira al subir: aquí no se
 * pierde nada. La `url` lleva dentro el id del cliente, así que se escribe fila a fila.
 */
async function moverDocumentos(tx: { attachment: { findMany: Function; updateMany: Function } }, merchantId: number, fusionadoId: number, principalId: number) {
  const where = { merchantId, entityType: 'customer', entityId: fusionadoId };
  const documentos: Array<{ id: number }> = await tx.attachment.findMany({ where, select: { id: true } });
  for (const { id } of documentos) {
    await tx.attachment.updateMany({ where: { ...where, id }, data: { entityId: principalId, url: `/admin/customers/${principalId}/documentos/${id}` } });
  }
}

/**
 * Ejecuta la fusión. Transaccional (todo o nada, aceptación 4): las doce tablas y el borrado caen
 * juntas o no cae ninguna. Lanza el motivo (`MotivoRechazoFusion`) si no se puede — la ruta lo
 * traduce a su código HTTP; aquí no hay copy (regla 30).
 */
export async function fusionarClientes(
  merchantId: number,
  principalId: number,
  fusionadoId: number,
): Promise<ResultadoFusion> {
  const [principal, fusionado] = await Promise.all([
    prisma.customer.findFirst({ where: { id: principalId, merchantId }, select: SELECT_FUSION }),
    prisma.customer.findFirst({ where: { id: fusionadoId, merchantId }, select: SELECT_FUSION }),
  ]);
  const facturasSinCongelar = (!principal || !fusionado) ? 0 : await prisma.invoice.count({
    where: { merchantId, customerId: fusionadoId, customerName: null },
  });
  const motivo = decidirRechazoFusion({
    principalId, fusionadoId,
    principalExiste: !!principal, fusionadoExiste: !!fusionado,
    facturasSinCongelar,
  });
  if (motivo) throw new Error(motivo);
  // `decidirRechazoFusion` ya garantiza que los dos existen si `motivo` es null.
  const p = principal!;
  const f = fusionado!;

  const nifDistintos = !!(p.taxId && f.taxId && normalizarNif(p.taxId) !== normalizarNif(f.taxId));
  const tagsUnidas = tagsParaPrisma(normalizarTags([...tagsDe(p), ...tagsDe(f)]));

  const [quotesMovidos, jobsMovidos, notasMovidas] = await prisma.$transaction(async (tx) => {
    const q = await tx.quote.updateMany({ where: { merchantId, customerId: fusionadoId }, data: { customerId: principalId } });
    const j = await tx.job.updateMany({ where: { merchantId, customerId: fusionadoId }, data: { customerId: principalId } });
    const cev = await tx.customerEvent.updateMany({ where: { merchantId, customerId: fusionadoId }, data: { customerId: principalId } });
    await tx.charge.updateMany({ where: { merchantId, customerId: fusionadoId }, data: { customerId: principalId } });
    await tx.quoteRequest.updateMany({ where: { merchantId, customerId: fusionadoId }, data: { customerId: principalId } });
    await tx.parteTrabajo.updateMany({ where: { merchantId, customerId: fusionadoId }, data: { customerId: principalId } });
    await tx.whatsAppMessage.updateMany({ where: { merchantId, customerId: fusionadoId }, data: { customerId: principalId } });
    // `email_messages` NO se toca aquí directo: `registroDeEnvios.ts` es el ÚNICO fichero que
    // puede escribir esa tabla (scrum508-los-cinco-dejan-fila.test.mjs).
    await reasignarClienteEnFusion(tx as any, merchantId, fusionadoId, principalId);
    await tx.maintenancePlan.updateMany({ where: { merchantId, customerId: fusionadoId }, data: { customerId: principalId } });
    // SCRUM-1291 · las direcciones de obra (SCRUM-1014). FK RESTRICT: sin moverlas, el `DELETE`
    // final falla y la fusión da 500 en cada reintento. Sin índice único: una dirección repetida
    // en los dos clientes no choca, el principal se queda con las dos (deduplicar sería borrar).
    await tx.customerSite.updateMany({ where: { merchantId, customerId: fusionadoId }, data: { customerId: principalId } });
    // SCRUM-914 · los equipos del cliente. La misma FK RESTRICT a `customers` que las direcciones
    // de obra: sin moverlos, el `DELETE` del fusionado falla y la fusión da 500. Su
    // `customerSiteId` sigue valiendo: las direcciones acaban de pasar al principal en la línea
    // de arriba, con su mismo id.
    await tx.equipment.updateMany({ where: { merchantId, customerId: fusionadoId }, data: { customerId: principalId } });
    // SCRUM-1058d · las facturas emitidas. SÓLO el enlace (regla 29, c.20474): añadir aquí otra
    // columna sería editar el documento. Lo vigila `scrum1058d-fusion-con-facturas.test.mjs`.
    await tx.invoice.updateMany({ where: { merchantId, customerId: fusionadoId }, data: { customerId: principalId } });

    await moverDocumentos(tx as any, merchantId, fusionadoId, principalId); // SCRUM-1775

    await tx.customer.updateMany({ where: { id: principalId, merchantId }, data: { tags: tagsUnidas } });

    // El apunte en el historial del que queda (aceptación 4) — DESPUÉS de mover los eventos
    // viejos del fusionado, para que éste sea el ÚLTIMO de la lista y no se confunda con ellos.
    await tx.customerEvent.create({
      data: {
        merchantId, customerId: principalId, type: 'fusion',
        title: `Fusionado con ${f.name}`,
        meta: { fusionadoId, fusionadoNombre: f.name, fusionadoTaxId: f.taxId, nifDistintos },
      },
    });

    // Desvincula a quien apuntara al fusionado como su empresa y lo borra — la MISMA función que
    // usa `deleteCustomer`, no una segunda copia de esa decisión.
    await desvincularYBorrar(tx as any, merchantId, fusionadoId);

    return [q.count, j.count, cev.count];
  });

  return { principalId, fusionadoId, quotesMovidos, jobsMovidos, notasMovidas, nifDistintos };
}
