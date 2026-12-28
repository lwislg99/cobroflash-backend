// src/modules/jobs/domain/job.service.ts — A13 (EXT3, JOB-1 · master Parte R)
// Trabajo MÍNIMO: feature de DINERO, no de organización. `terminado` es el
// trigger limpio del segundo tramo (V2: el resto JAMÁS se cobra solo).
// FSM (Parte L, regla 27 — estados CERRADOS):
//   pendiente_agendar → agendado(scheduledAt) → en_curso → terminado → cerrado
//   (+ terminado → en_curso, «Volver a en curso», SCRUM-2010 B2)
import { prisma } from '../../../core/db/prisma';
import { Prisma } from '@prisma/client';
import { facturasPorSuDocumento } from './facturasPorSuDocumento'; // SCRUM-2016
import { facturasDeAlbaran, trabajosDeLaFacturaDeAlbaran } from './facturasDeAlbaran'; // SCRUM-2016 p.3
import { trabajosDeLaSoltada } from './soltarLoFacturado'; // SCRUM-2195
import { recordAudit } from '../../system/audit.service';
import { diaNaturalEn } from '../../../core/zonaDelMerchant'; // SCRUM-2198g
import { sumarMeses, venceElDia } from '../../maintenance/domain/agendaRevisiones'; // SCRUM-2198g
import { revisionCompleta, type ListaDelParte } from './listaComprobacion'; // SCRUM-2198g

export const JOB_STATES = ['pendiente_agendar', 'agendado', 'en_curso', 'terminado', 'cerrado'] as const;
export type JobState = (typeof JOB_STATES)[number];

// SCRUM-66 (TRABAJO-4): tipo de operación fiscal del Trabajo (enum CERRADO, patrón de
// ALBARAN_MODOS_VALORACION). OPERACIONES_SUELTAS = varias visitas al mismo cliente →
// recapitulativa mensual (art. 13 RD 1619/2012); TRABAJO_UNICO = una sola prestación →
// factura al concluir. Default TRABAJO_UNICO (el caso actual de YaQu). El motor de
// facturación que LO RESPETA es SCRUM-17; aquí solo se persiste la elección del pro.
export const JOB_TIPOS_OPERACION = ['OPERACIONES_SUELTAS', 'TRABAJO_UNICO'] as const;
export type JobTipoOperacion = (typeof JOB_TIPOS_OPERACION)[number];

// Transiciones permitidas (L es lineal; agendado puede re-agendarse a sí mismo
// cambiando la fecha, y volver a pendiente_agendar si se des-programa).
//
// 🔴 SCRUM-1900 (obra B) · `pendiente_agendar → en_curso` EXISTE, y explícita. Fila L firmada
// (SCRUM-1656, uso nº25; decisión del fundador c.23099): «pendiente_agendar | agendado → en_curso al
// abrir el primer parte; si no tenía fecha, scheduledAt = alta; no hay paso Empezar; agendado no es
// obligatorio». Quien la usa es `empezarTrabajoAlAbrirParte` (abajo). `agendado` deja de ser paso
// obligado, pero `scheduledAt` NO deja de existir en un `en_curso`: quien llegue sin fecha la recibe
// en el mismo paso (aquí y en el PATCH de `jobs.routes.ts`), que es lo que el export da por cierto.
//
// 🔴 SCRUM-2010 B2 · `terminado → en_curso` EXISTE: «Volver a en curso», MIENTRAS NO ESTÉ CERRADO.
// GO del fundador: `panel-yaqu/eventos.log`, `go-2010-reabrir`, «go», 2026-12-11T07:16:35.528Z, que
// firma también el texto. Lo que hace con el cobro lo dijo la tarjeta y es lo que pasa sin más código:
// «Cobrar el resto» (`collect-rest`) exige `terminado`, así que desaparece mientras está en curso y
// vuelve al terminarlo; y como cuenta las facturas YA EMITIDAS de cada presupuesto (dentro del cerrojo
// de serie, SCRUM-814), al volver emite el tramo que queda, nunca otra vez uno pedido o pagado. Reabrir
// no toca facturas, cobros ni `totalCobrado`. `cerrado` sigue SIN salida: es lo irreversible.
// Es una acción MANUAL: añadir un presupuesto adicional a un terminado NO lo reabre (SCRUM-195).
const TRANSITIONS: Record<JobState, JobState[]> = {
  pendiente_agendar: ['agendado', 'en_curso'],
  agendado: ['agendado', 'pendiente_agendar', 'en_curso'],
  en_curso: ['terminado'],
  terminado: ['cerrado', 'en_curso'],
  cerrado: [],
};

export function canTransition(from: string, to: string): boolean {
  return (TRANSITIONS[from as JobState] || []).includes(to as JobState);
}

/** Los estados desde los que abrir un parte EMPIEZA el trabajo (SCRUM-1900, fila L firmada nº25). */
const ESTADOS_QUE_EMPIEZAN_CON_UN_PARTE: readonly JobState[] = ['pendiente_agendar', 'agendado'];

/** Lo mínimo de un cliente de Prisma (o de una `tx`) que necesita `empezarTrabajoAlAbrirParte`. */
export interface ClienteParaEmpezar {
  job: { updateMany(args: { where: any; data: any }): Promise<{ count: number }> };
}

/**
 * SCRUM-1900 (obra B) · ABRIR EL PRIMER PARTE ES EMPEZAR EL TRABAJO.
 *
 * Se llama DENTRO de la transacción que crea el parte (`POST /admin/partes`): o nacen los dos —el
 * parte y el `en_curso`— o ninguno.
 *
 * ⚠️ «El primero» se decide por el ESTADO, no contando partes, y es deliberado. Un trabajo que ya
 * está `en_curso` (o más allá) no vuelve a transicionar —la FSM no tiene vuelta atrás desde
 * `en_curso`—, así que «los partes siguientes no re-transicionan» se cumple solo. Y un trabajo
 * VIEJO que tiene partes pero sigue `agendado` (nadie pulsó «Empezar» antes de que se quitara)
 * empieza con el siguiente parte, en vez de quedarse sin forma de llegar a `en_curso`.
 *
 * Las dos escrituras son CONDICIONALES y filtran por merchant (regla 2): la primera sólo cambia
 * un trabajo que sigue en un estado que empieza (dos partes a la vez → uno transiciona, el otro
 * encuentra 0 filas), y la segunda sólo pone fecha si no la tenía — una cita ya puesta no se pisa.
 *
 * Devuelve si el trabajo ha empezado AHORA.
 */
export async function empezarTrabajoAlAbrirParte(
  tx: ClienteParaEmpezar,
  args: { jobId: number; merchantId: number; alta: Date },
): Promise<boolean> {
  const empezado = await tx.job.updateMany({
    where: { id: args.jobId, merchantId: args.merchantId, status: { in: [...ESTADOS_QUE_EMPIEZAN_CON_UN_PARTE] } },
    data: { status: 'en_curso' },
  });
  if (empezado.count === 0) return false;
  // «si no tenía fecha, scheduledAt = alta»: la del parte, el mismo instante.
  await tx.job.updateMany({
    where: { id: args.jobId, merchantId: args.merchantId, scheduledAt: null },
    data: { scheduledAt: args.alta },
  });
  return true;
}

/** SCRUM-2198ab · lo más atrás que se admite: una firma que lleve más tiempo en el móvil cuenta el día en que llega. */
const FIRMA_EN_LA_COLA_MAX_MS = 7 * 24 * 60 * 60 * 1000;

/**
 * SCRUM-2198ab · DE QUÉ DÍA ES LA REVISIÓN. Firmada sin cobertura el 31 y subida el 2, es del 31. `haceMs` es lo que el
 * móvil dice que lleva firmada, restado del reloj del SERVIDOR, como el «Parar» de SCRUM-307. Sin él, en el futuro, de
 * más de siete días o con cualquier otra cosa, la hora en que llegó. 🔴 Solo para la fecha de la revisión: la hora de la
 * firma, la huella y el papel llevan siempre la del servidor.
 */
export function diaDeLaRevision(haceMs: unknown, llegada: Date): Date {
  return typeof haceMs === 'number' && haceMs >= 0 && haceMs <= FIRMA_EN_LA_COLA_MAX_MS ? new Date(llegada.getTime() - haceMs) : llegada;
}

/**
 * SCRUM-2198g · EL TÉCNICO FIRMA UN PARTE CON LISTA: se guarda su firma y, si entre todas las visitas firmadas no
 * queda nada sin contestar, se apunta la revisión como hecha y se calcula la próxima. Todo o nada.
 *
 * 🔴 El cerrojo del trabajo va ANTES de firmar. Dos visitas del mismo trabajo firmadas a la vez no se ven la una a la
 * otra: sin él, cada una diría «aún falta lo de la otra» y la revisión no se completaría nunca.
 *
 * Firmar no la termina: si el local estaba cerrado, el parte queda firmado y la revisión sigue pendiente. No cambia el
 * estado del trabajo, ni crea presupuestos ni facturas, ni manda nada.
 */
export async function firmarYCompletarRevision<T>(
  tx: Prisma.TransactionClient,
  visita: { merchantId: number; jobId: number; lista: ListaDelParte; firmadoEl: Date; zona: string },
  firmar: (tx: Prisma.TransactionClient) => Promise<T>,
): Promise<T> {
  const { merchantId, jobId, lista, firmadoEl, zona } = visita;
  await tx.$queryRaw(Prisma.sql`SELECT "id" FROM "jobs" WHERE "id" = ${jobId} AND "merchant_id" = ${merchantId} FOR NO KEY UPDATE`);
  const firmado = await firmar(tx);

  const visitas = await tx.parteTrabajo.findMany({
    where: { merchantId, jobId, firmadoTecnicoAt: { not: null } }, select: { checklist: true },
  });
  if (!revisionCompleta(lista, visitas)) return firmado;

  const dia = diaNaturalEn(firmadoEl, zona);
  const suTrabajo = { id: jobId, merchantId };
  const { count } = await tx.job.updateMany({
    where: { ...suTrabajo, maintenanceCompletedOn: null }, data: { maintenanceCompletedOn: new Date(dia) },
  });
  if (count === 0) return firmado; // ya estaba completa: su próxima fecha ya se calculó

  const job = await tx.job.findFirst({ where: suTrabajo, select: { maintenancePlanId: true } });
  const plan = job?.maintenancePlanId == null ? null : await tx.maintenancePlan.findFirst({
    where: { id: job.maintenancePlanId, merchantId }, select: { id: true, intervalMonths: true },
  });
  if (plan) {
    const proxima = venceElDia(sumarMeses(dia, plan.intervalMonths), zona);
    // SCRUM-2198am · nunca hacia atrás: mientras este parte esperaba cobertura se pudo apuntar otra revisión más reciente.
    await tx.maintenancePlan.updateMany({ where: { id: plan.id, merchantId, OR: [{ lastDoneOn: null }, { lastDoneOn: { lte: new Date(dia) } }] }, data: { lastDoneOn: new Date(dia), nextDueAt: proxima } });
  }
  return firmado;
}

/**
 * Auto-creación al quote→accepted. Fire-and-forget en los call-sites: JAMÁS rompe el flujo de
 * aceptación.
 *
 * SCRUM-195 · LA IDEMPOTENCIA YA NO DESCANSA EN `jobs.quote_id UNIQUE`, y decirlo importa
 * porque ese `@unique` seguirá ahí hasta el paso 2 y se lee como si protegiera algo que no
 * protege: impide que dos Jobs reclamen el MISMO Quote, no que un Quote ADICIONAL fabrique un
 * segundo Job. Quien decide ahora es `Quote.jobId`.
 */
export async function ensureJobForQuote(quoteId: number, prismaClient = prisma): Promise<void> {
  try {
    const quote = await prismaClient.quote.findUnique({
      where: { id: quoteId },
      // SCRUM-10: además del contexto, el total (para congelarlo) y el nº + cliente (para el título).
      // SCRUM-52: teamMemberId = creador del presupuesto → autoría del operario en el Job.
      // SCRUM-195: `jobId` — la pertenencia, que es lo que decide si hay que crear Trabajo.
      select: {
        id: true, merchantId: true, customerId: true, status: true,
        total: true, quoteNumber: true, teamMemberId: true, jobId: true,
        // SCRUM-1519e: `merchantId` del cliente, para no copiar al Trabajo el de otro negocio.
        customer: { select: { name: true, merchantId: true } },
      },
    });
    if (!quote || quote.status !== 'accepted') return;


    // ─────────────────────────────────────────────────────────────────────────
    // SCRUM-195 (rebanada 1) · EL FALLO SILENCIOSO QUE ESTO CIERRA
    //
    // Hasta aquí la pertenencia se preguntaba SOLO por `Job.quoteId`. Con varios Quotes por
    // Job, un presupuesto ADICIONAL tiene un `quoteId` distinto del que el Job apunta, así que
    // el `findUnique` no encontraba nada y **se creaba un SEGUNDO Trabajo**: el pro veía dos
    // donde hay uno, con el dinero repartido entre ambos.
    //
    // Y no saltaba nada. El `@unique` de `Job.quoteId` no protege de esto: solo impediría que
    // DOS Jobs reclamaran el MISMO Quote, que no es lo que pasa aquí. Silencio completo.
    //
    // Ahora se pregunta primero por `Quote.jobId`, que es el sentido que admite varios.
    // ya pertenece a un Trabajo (el original, o el suyo si es adicional)
    if (quote.jobId) {
      // SCRUM-1370 · no se crea Trabajo, pero el cliente acaba de aceptar más dinero en éste.
      await escribirTotalAceptado(quote.jobId, quote.merchantId, prismaClient);
      return;
    }

    // Sentido VIEJO, mientras conviven (paso 1: `Job.quoteId` no se retira). Un par anterior al
    // backfill tiene Job pero el Quote todavía no lo sabe: no se crea nada y se ANOTA la
    // pertenencia, que es el backfill haciéndose solo por el camino caliente.
    const existing = await prismaClient.job.findUnique({ where: { quoteId: quote.id }, select: { id: true } });
    if (existing) {
      await prismaClient.quote.update({ where: { id: quote.id }, data: { jobId: existing.id } });
      await escribirTotalAceptado(existing.id, quote.merchantId, prismaClient); // SCRUM-1370
      return;
    }
    // ── SCRUM-317 (G2) · EL TRABAJO YA NO NACE LLAMÁNDOSE «Presupuesto #N» ──────────────
    //
    // Antes se autogeneraba `Presupuesto #<num> · <cliente>` y se guardaba en `Job.titulo`: el
    // objeto central del producto presentándose como una fase del presupuesto, que es justo la
    // tesis que nos separa de un facturador al uso.
    //
    // Ahora nace SIN título y lo pone el profesional si quiere (PATCH). Mientras no lo ponga, la
    // pantalla se titula con el CLIENTE — que siempre existe — y el presupuesto se queda como
    // documento de ORIGEN, no como nombre.
    //
    // ⚠️ Los Trabajos YA CREADOS conservan su título viejo: es una columna con datos, no un
    // cálculo. NO se hace backfill (decisión del fundador, 5-ago-2026), coherente con la regla
    // fechada del 2-ago: los datos de producción son de prueba y lo que importa es que los
    // registros NUEVOS nazcan bien.

    // 🔴 SCRUM-1519e · EL CLIENTE TIENE QUE SER DE ESTE NEGOCIO, o el Trabajo nace cruzado: el
    // `create` de abajo copia `customerId` del presupuesto sin preguntar de quién es (J1, SCRUM-1519
    // c.19192: CRUZA 2 de 2). Decisión del fundador (c.19205 ②): la aceptación NO falla —la hace el
    // cliente final, y el problema de datos no es suyo—, el Trabajo NO se crea y queda una fila de
    // auditoría que alguien vea. Va aquí, justo antes de crear: los dos caminos de arriba no copian
    // el cliente a ningún sitio. Un cliente que no aparece cuenta como ajeno: se falla cerrado.
    if (quote.customer?.merchantId !== quote.merchantId) {
      recordAudit({
        merchantId: quote.merchantId,
        teamMemberId: quote.teamMemberId,
        action: 'trabajo_omitido_cliente_ajeno', // APROBADO · SCRUM-1519 comentario 19913
        entityType: 'quote',
        entityId: quote.id,
        meta: { quoteId: quote.id, customerId: quote.customerId },
      });
      return;
    }

    const job = await prismaClient.job.create({
      data: {
        merchantId: quote.merchantId,
        customerId: quote.customerId,
        quoteId: quote.id,
        status: 'pendiente_agendar',
        // SCRUM-10: campos del contenedor "Trabajo". direccion sin fuente hoy → null.
        // SCRUM-317: `titulo` tampoco se rellena al crear — lo pone el pro (PATCH), y mientras
        // no lo ponga la pantalla se titula con el cliente.
        //
        // ─────────────────────────────────────────────────────────────────────────────────
        // 🔴 SCRUM-431 · ANTES DE ABRIR UN ESCRITOR PARA `titulo` O `direccion`, LEE ESTO.
        //
        // **Los dos entran en el HASH de la firma de los albaranes de este Trabajo, y se leen EN
        // VIVO al verificar.** El sobre no guarda su valor: guarda el hash. Quien verifica vuelve
        // a leer el `Job` DE HOY (`albaranBarrido.ts:113,115` → `albaranVerificacion.ts:178,229`).
        //
        //   · `direccion`      → campo `obra` del sobre **v:1**
        //   · `titulo`         → campo `referenciaTrabajo` del sobre **v:1 Y v:2**
        //
        // Consecuencia, medida (SCRUM-431 §1): **cambiar cualquiera de los dos hace que el hash
        // recalculado de un albarán ya firmado deje de coincidir**, y el verificador dirá «EL
        // CONTENIDO YA NO ES EL QUE SE FIRMÓ» sobre un documento que nadie ha tocado. No es
        // hipotético: `verificarSobre` corre de verdad en el paquete de evidencias
        // (`src/modules/fiscal/evidencias/paquete.repo.ts:95`).
        //
        // `titulo` YA tiene escritor (`jobs.routes.ts`, SCRUM-317) y `direccion` lo estrena
        // SCRUM-424 — que por eso se niega a escribirla si el Trabajo tiene un albarán firmado en
        // una versión que la lee. **Si abres otro escritor, hereda ese candado o lo rompes.**
        //
        // Y no es solo cosa del `Job`: `Customer.name`/`legalName` y `Merchant.legalName`/`taxId`
        // están en el MISMO caso, en las dos versiones de sobre. La solución de fondo (congelar el
        // contenido dentro del sobre) es la propuesta P4 de `docs/master/SCRUM-431.md`, sin aprobar.
        // ─────────────────────────────────────────────────────────────────────────────────
        // Decimal(12,2): al nacer hay UN aceptado, así que su total ES la suma. Las aceptaciones
        // siguientes la recalculan en `escribirTotalAceptado` (SCRUM-1370).
        totalAceptado: quote.total,
        // totalCobrado = 0 por default (materializado; su lógica de sumar cobros = SCRUM-13)
        // SCRUM-52: autoría = creador del presupuesto (quote.teamMemberId), NO quien acepta
        // (suele ser admin). null (owner) → operarioId null.
        operarioId: quote.teamMemberId,
      },
    });
    // SCRUM-195 · ANOTAR LA PERTENENCIA EN EL SENTIDO NUEVO. Sin esto la columna del paso 1
    // seguiría muerta: existe en el schema y en la base, y no la escribe nadie.
    //
    // NO va en transacción con el `create`, y es deliberado: si esta escritura fallara, el par
    // queda en el estado VIEJO (Job con `quoteId`, Quote sin `jobId`) — que es exactamente lo
    // que la mitad legada de `quotesDelJob` sabe resolver. Degrada al comportamiento de hoy, no
    // a uno roto. Meter una transacción aquí compraría atomicidad contra un fallo que no deja
    // daño, a cambio de que este camino —fire-and-forget y best-effort por diseño— pueda
    // bloquear filas del accept.
    await prismaClient.quote.update({ where: { id: quote.id }, data: { jobId: job.id } });

    // SCRUM-52: traza de autoría del operario en la creación del Trabajo (fire-and-forget,
    // como el resto de recordAudit). teamMemberId = operarioId (null = propietario).
    recordAudit({
      merchantId: quote.merchantId,
      teamMemberId: quote.teamMemberId,
      action: 'operario_asignado',
      entityType: 'job',
      entityId: job.id,
    });
  } catch (err: any) {
    console.error('[jobs] ensureJobForQuote omitido:', err?.message || err);
  }
}

/**
 * SCRUM-1370 · `Job.totalAceptado` = LA SUMA DE LO QUE EL CLIENTE HA ACEPTADO en ese Trabajo.
 *
 * EL FALLO QUE CIERRA, reproducido el 2-oct-2026: la columna sólo se escribía al CREAR el Trabajo
 * desde una aceptación. Un adicional aceptado, o el presupuesto colgado de un Trabajo abierto sin
 * presupuesto (SCRUM-651/1274), no la tocaba: `ensureJobForQuote` salía antes. La ficha no lo
 * notaba (`dineroDelTrabajo` mira los presupuestos), pero los informes por operario y la
 * exportación SUMAN la columna, y para ellos ese dinero no existía.
 *
 * Se recalcula ENTERA desde los presupuestos del Trabajo, como `recalcJobCobradoForJob`: una
 * aceptación entregada dos veces no suma dos veces. Sin ningún aceptado la suma es `null`, no 0: `null` es
 * «nadie ha aceptado nada» (SCRUM-1355). Desde su único llamador siempre hay al menos uno.
 *
 * 🔴 SÓLO SE LLAMA DESDE `ensureJobForQuote`, y la columna no tiene más escritor que este fichero
 * (lo vigila `tests/scrum1370-total-aceptado-es-la-suma`). Se escribe al aceptar y no se deriva al
 * leer porque la suman `metrics`, `team` y `exports`: derivarla serían cuatro cálculos del mismo
 * dinero. No hay backfill: las filas anteriores cambian en su siguiente aceptación.
 *
 * No lanza por su cuenta: corre dentro del `try` de `ensureJobForQuote`, que es best-effort.
 */
async function escribirTotalAceptado(jobId: number, merchantId: number, prismaClient = prisma): Promise<void> {
  const quoteIds = await quotesDelJob(jobId, prismaClient);
  if (quoteIds.length === 0) return;
  const agg = await prismaClient.quote.aggregate({
    where: { id: { in: quoteIds }, merchantId, status: 'accepted' }, // regla 2
    _sum: { total: true },
  });
  await prismaClient.job.update({ where: { id: jobId }, data: { totalAceptado: agg._sum.total } });
}

/**
 * NÚCLEO (SCRUM-13 · madurado en SCRUM-28): materializa `Job.totalCobrado` = SUMA
 * DESDE CERO del `total` de las **Invoices en estado 'paid'** del Quote de ese Job.
 * La Invoice pagada es el denominador común de "cobrado" de TODOS los métodos:
 *   - tarjeta / Mercado Pago → el webhook marca la Invoice `paid` (`ensureInvoiceForCharge`)
 *   - Bizum / transferencia manual → `updateInvoiceStatusAdmin` marca la Invoice `paid`
 * 1 tramo = 1 Invoice → sin doble conteo. Idempotente por diseño (recalcula el total
 * ENTERO cada vez → un evento duplicado no cuenta dos veces). Best-effort: nunca lanza.
 */
/**
 * Los Quotes que pertenecen a un Job. **ÚNICO punto que resuelve la pertenencia**
 * (SCRUM-37 mec. 2 · SCRUM-195): la promesa de aquel comentario —«cuando llegue `Quote.jobId`
 * pasará a ser un `findMany` y nada más de este fichero se entera»— **ya está cumplida aquí**,
 * y por eso el resto del fichero no cambió al pasar al 1:N.
 *
 * Devuelve la UNIÓN de los dos sentidos mientras conviven; el porqué, dentro.
 *
 * Existe para que la agregación de dinero deje de estar escrita en términos de «el quote» —
 * ver el porqué en `recalcJobCobradoForJob`.
 */
export async function quotesDelJob(jobId: number, prismaClient = prisma): Promise<number[]> {
  // El Job va PRIMERO, y no es orden casual: de él sale el `merchantId` con el que se acota la
  // consulta de abajo. Sin eso, `quote.findMany({ where: { jobId } })` sería una lectura sin
  // ninguna comprobación de merchant — una excepción nueva al censo de SCRUM-243, y de las que
  // se pueden evitar en vez de declarar.
  const job = await prismaClient.job.findUnique({
    where: { id: jobId },
    select: { quoteId: true, merchantId: true },
  });
  if (!job) return [];

  // SCRUM-195 (rebanada 1) · LA PERTENENCIA SE LEE POR `Quote.jobId`, que es el sentido que
  // admite varios. Éste es el `findMany` que anunciaba el comentario de arriba.
  const porQuote = await prismaClient.quote.findMany({
    where: { jobId, merchantId: job.merchantId }, // regla 2: toda lectura filtra por merchant
    select: { id: true },
  });

  // ⚠️ Y ADEMÁS EL SENTIDO VIEJO, mientras los dos conviven (paso 1 del ticket: `Job.quoteId`
  // NO se retira). No es cinturón y tirantes: es lo que impide un fallo de DINERO durante la
  // ventana entre mergear esto y correr el backfill en cada base.
  //
  // Sin esta mitad, un Job cuyo Quote todavía no tiene `jobId` devolvería `[]`, y la agregación
  // sumaría CERO facturas pagadas: `totalCobrado` bajaría a 0 en un Job cobrado. El backfill de
  // producción lo ejecuta el fundador y no tiene por qué caer en el mismo momento que el
  // despliegue, así que la ventana existe de verdad.
  //
  // El PASO 2 (retirar `Job.quoteId`) es lo que borra esta mitad, y entonces `tsc` señala solo
  // lo que quede: ése es el ratchet, no la limpieza.
  const ids = new Set(porQuote.map((q) => q.id));
  if (job.quoteId) ids.add(job.quoteId);
  return [...ids];
}

/**
 * NÚCLEO REAL: materializa `Job.totalCobrado` sumando las Invoices `paid` de **TODOS** los
 * quotes del Job.
 *
 * ⚠️ POR QUÉ SE SUMA POR JOB Y NO POR QUOTE — arreglado ANTES de que el bug pueda ocurrir
 * (SCRUM-37, recon del mecanismo 2). La versión anterior hacía:
 *
 *     const job = await prisma.job.findUnique({ where: { quoteId } });
 *     if (!job) return;                                              // ①
 *     const agg = await prisma.invoice.aggregate({ where: { quoteId, status:'paid' } });
 *     await prisma.job.update({ data: { totalCobrado: agg._sum.total ?? 0 } });   // ②
 *
 * Con 1:1 es correcto. En cuanto un Job tenga VARIOS quotes (presupuestos adicionales),
 * fallan las dos líneas y la segunda es destructiva:
 *
 *   ① **Silencio.** Un presupuesto adicional no tiene Job apuntándole (`Job.quoteId` sigue
 *      señalando al original) → `findUnique` da `null` → la función se va sin hacer nada.
 *      Cobrar el extra no movería el total, y nadie vería un error.
 *   ② **El total BAJA después de cobrar.** El `aggregate` sumaba solo las facturas de ESE
 *      quote y **sobrescribía**: cobrar un extra de 200 € sobre un Job con 3.000 € ya
 *      cobrados dejaba `totalCobrado = 200`.
 *
 * Es el patrón de SCRUM-141 y de `vat_default`: un agregado materializado que deja de cuadrar
 * con lo que agrega. Y aquí no es un dato feo en pantalla — es el número con el que el pro
 * sabe cuánto le deben.
 *
 * **Con 1:1 el resultado es IDÉNTICO al de antes** (la lista tiene un solo quote), así que
 * este cambio es seguro y verificable hoy; lo que hace es dejar la bomba desactivada de
 * antemano, en vez de tener que acordarse al abrir el schema.
 *
 * Sigue siendo idempotente por diseño (recalcula el total ENTERO cada vez → un evento
 * duplicado no cuenta dos veces) y best-effort: nunca lanza.
 */
export async function recalcJobCobradoForJob(jobId: number, prismaClient = prisma, tuvoFacturas = false): Promise<void> {
  try {
    if (!Number.isInteger(jobId)) return;
    const quoteIds = await quotesDelJob(jobId, prismaClient);
    const sueltas = await facturasSinSuPresupuesto(jobId, quoteIds, prismaClient);
    // Sin quotes NI facturas sueltas no se toca el total: un Job manual (SCRUM-51) puede no tener
    // ninguno, y escribir 0 ahí borraría un cobro registrado por otra vía.
    // SCRUM-2195 · `tuvoFacturas`: las tuvo y se soltaron al rectificarlas enteras. Con su R1 suman cero, y ahí sí se escribe.
    if (!tuvoFacturas) {
      if (quoteIds.length === 0 && sueltas.length === 0) return;
    }
    // SCRUM-2195 · sin la R1 de una factura que nunca se cobró: nace `paid` en negativo y restaría un dinero
    // que no entró. Vuelta a facturar y cobrada, el trabajo diría «cobrado 0». Cuáles son lo dice SCRUM-2190.
    // Solo se pregunta si hay alguna R1, que es lo raro.
    const cobradas = quoteIds.length === 0 ? [] : await prismaClient.invoice.findMany({
      where: { quoteId: { in: quoteIds }, status: 'paid' }, select: { merchantId: true, type: true },
    });
    const r1 = cobradas.find((f) => f.type === 'R1');
    const sinCobro = r1 ? await (await import('../../billing/domain/rectificadaEntera')).r1DeLoNoCobrado(r1.merchantId) : [];
    const agg = quoteIds.length === 0 ? null : await prismaClient.invoice.aggregate({
      where: { quoteId: { in: quoteIds }, status: 'paid', ...(sinCobro.length ? { id: { notIn: sinCobro } } : {}) },
      _sum: { total: true },
    });
    const cobradasSueltas = sueltas.filter((f) => f.status === 'paid');
    // Sin sueltas cobradas se escribe EXACTAMENTE lo de antes: el camino del presupuesto no cambia.
    const totalCobrado = cobradasSueltas.length === 0
      ? agg?._sum.total ?? 0
      : cobradasSueltas.reduce((s, f) => s.plus(String(f.importe)), new Prisma.Decimal(String(agg?._sum.total ?? 0)));
    await prismaClient.job.update({ where: { id: jobId }, data: { totalCobrado } });
  } catch (err: any) {
    console.error('[jobs] recalcJobCobradoForJob:', err?.message || err);
  }
}

/**
 * SCRUM-2016 · LAS FACTURAS DEL TRABAJO QUE NO VIENEN DE SUS PRESUPUESTOS: la «Factura del trabajo»
 * (SCRUM-1980) y la del parte (1780c) se emiten con `quoteId` NULL, y al trabajo solo las ata la marca
 * `invoiceId` de sus partes o gastos. El `aggregate` de arriba no las veía: cobrar una no movía el
 * cobrado del trabajo. Mismo criterio que la ficha (`facturasPorSuDocumento`, SCRUM-2015): ata por la
 * marca, con su rectificativa, y solo del merchant del trabajo (regla 2). La que ADEMÁS es de un
 * presupuesto del trabajo ya la cuenta el `aggregate`, y aquí se salta: no se cuenta dos veces.
 *
 * SCRUM-2016 p.3 (fundador, c.23713) · Y LAS DE ALBARÁN, cada una por lo que le toca a ESTE trabajo: una
 * recapitulativa junta varios, y su total entero contaría el mismo dinero en cada uno. Por eso lo que se
 * suma es `importe`, no `total`.
 */
async function facturasSinSuPresupuesto(jobId: number, quoteIds: number[], prismaClient: typeof prisma) {
  const job = await prismaClient.job.findUnique({ where: { id: jobId }, select: { merchantId: true } });
  if (!job) return [];
  const porDocumento = await facturasPorSuDocumento(prismaClient, [{ id: jobId, merchantId: job.merchantId, quoteIds }]);
  const deAlbaran = (await facturasDeAlbaran(prismaClient, [{ id: jobId, merchantId: job.merchantId }])).get(jobId) ?? [];
  const deDocumento = (porDocumento.get(jobId) ?? []).filter((f) => f.quoteId == null || !quoteIds.includes(f.quoteId));
  return [
    ...deDocumento.map((f) => ({ status: f.status, importe: f.total })),
    ...deAlbaran.map((f) => ({ status: f.status, importe: f.parteDelTrabajo })),
  ];
}

/**
 * SCRUM-2016 · El trabajo de una factura SIN presupuesto: el de la marca que la ata (parte o
 * gasto). Una rectificativa se busca por la marca de la factura que rectifica. Las marcas, del merchant
 * de la factura (regla 2). Un gasto histórico (`job_id` NULL, SCRUM-1898) llega por su presupuesto.
 * Una de albarán puede tocar a VARIOS trabajos (p.3): van todos.
 */
async function trabajosPorLaMarcaDeLaFactura(
  invoiceId: number,
  inv: { merchantId: number; rectifiesId: number | null },
  prismaClient: typeof prisma,
): Promise<number[]> {
  const marcada = inv.rectifiesId ?? invoiceId;
  const parte = await prismaClient.parteTrabajo.findFirst({
    where: { invoiceId: marcada, merchantId: inv.merchantId, jobId: { not: null } }, // regla 2
    select: { jobId: true },
  });
  if (parte?.jobId != null) return [parte.jobId];
  const gasto = await prismaClient.expense.findFirst({
    where: { invoiceId: marcada, merchantId: inv.merchantId }, // regla 2
    select: { jobId: true, quoteId: true },
  });
  if (gasto?.jobId != null) return [gasto.jobId];
  if (gasto?.quoteId != null) return trabajosDelQuote(gasto.quoteId, prismaClient);
  return [...await trabajosDeLaFacturaDeAlbaran(prismaClient, marcada, inv.merchantId)];
}

/** El trabajo de un presupuesto (o ninguno). */
async function trabajosDelQuote(quoteId: number, prismaClient: typeof prisma): Promise<number[]> {
  // SCRUM-195 (rebanada 1) · SE RESUELVE POR `Quote.jobId`, que es lo que anunciaba este
  // comentario. El fallo que cierra: con el `findUnique` por `Job.quoteId`, un ADICIONAL daba
  // `null` y la función se iba muda — cobrar el extra no movía el total del Trabajo.
  const quote = await prismaClient.quote.findUnique({ where: { id: quoteId }, select: { jobId: true } });
  if (quote?.jobId != null) return [quote.jobId];
  // Sentido viejo, mientras conviven: par anterior al backfill. Misma razón que en
  // `quotesDelJob` — sin esto, durante la ventana previa al backfill se dejaría de
  // recalcular y el total se quedaría congelado tras un cobro.
  const job = await prismaClient.job.findUnique({ where: { quoteId }, select: { id: true } });
  return job ? [job.id] : []; // sin Job: el Quote no tiene
}

/** SCRUM-2190l · Los trabajos que toca una factura: por su presupuesto o, sin él, por su marca (SCRUM-2016). */
async function trabajosDeLaFactura(invoiceId: number, prismaClient: typeof prisma): Promise<number[]> {
  const inv = await prismaClient.invoice.findUnique({
    where: { id: invoiceId }, select: { quoteId: true, merchantId: true, rectifiesId: true },
  });
  if (!inv) return [];
  return inv.quoteId ? trabajosDelQuote(inv.quoteId, prismaClient) : trabajosPorLaMarcaDeLaFactura(invoiceId, inv, prismaClient);
}

/** SCRUM-2195 · Una rectificativa que ya no llega a ningún trabajo: las marcas de su original se soltaron. Los dice la auditoría. */
async function trabajosDeSuOriginalSoltada(invoiceId: number, prismaClient: typeof prisma): Promise<number[]> {
  const inv = await prismaClient.invoice.findUnique({ where: { id: invoiceId }, select: { merchantId: true, rectifiesId: true } });
  return inv?.rectifiesId == null ? [] : trabajosDeLaSoltada(prismaClient, inv.rectifiesId, inv.merchantId);
}

/**
 * Entrada por Quote: resuelve SU Job y delega en el núcleo por Job. Se conserva la firma
 * porque la usan los tres wrappers; lo que cambia es que ya no agrega en términos del quote.
 */
export async function recalcJobCobradoForQuote(quoteId: number, prismaClient = prisma): Promise<void> {
  try {
    if (!Number.isInteger(quoteId)) return;
    for (const jobId of await trabajosDelQuote(quoteId, prismaClient)) await recalcJobCobradoForJob(jobId, prismaClient);
  } catch (err: any) {
    console.error('[jobs] recalcJobCobradoForQuote:', err?.message || err);
  }
}

/** Wrapper para los webhooks de pago (SCRUM-13): resuelve el Quote desde el Charge (por
 * su Invoice o el charge principal) y llama al núcleo. NO duplica el cálculo. */
export async function recalcJobCobradoForCharge(chargeId: number, prismaClient = prisma): Promise<void> {
  try {
    if (!Number.isInteger(chargeId)) return;
    const inv = await prismaClient.invoice.findFirst({
      where: { chargeId }, select: { id: true, quoteId: true, merchantId: true, rectifiesId: true },
    });
    let quoteId = inv?.quoteId ?? null;
    if (!quoteId) {
      const q = await prismaClient.quote.findFirst({ where: { chargeId }, select: { id: true } });
      quoteId = q?.id ?? null;
    }
    if (quoteId) await recalcJobCobradoForQuote(quoteId, prismaClient);
    // SCRUM-2016: la factura del cobro no es de un presupuesto (1980, 1780c) → por su marca.
    else if (inv) {
      for (const jobId of await trabajosPorLaMarcaDeLaFactura(inv.id, inv, prismaClient)) await recalcJobCobradoForJob(jobId, prismaClient);
    }
  } catch (err: any) {
    console.error('[jobs] recalcJobCobradoForCharge:', err?.message || err);
  }
}

/** Wrapper para el cobro MANUAL (SCRUM-28, Bizum/transferencia): resuelve el Quote desde
 * la Invoice marcada `paid` y llama al mismo núcleo. NO duplica el cálculo. */
export async function recalcJobCobradoForInvoice(invoiceId: number, prismaClient = prisma): Promise<void> {
  try {
    if (!Number.isInteger(invoiceId)) return;
    const jobIds = await trabajosDeLaFactura(invoiceId, prismaClient);
    for (const jobId of jobIds) await recalcJobCobradoForJob(jobId, prismaClient);
    if (jobIds.length > 0) return;
    for (const jobId of await trabajosDeSuOriginalSoltada(invoiceId, prismaClient)) await recalcJobCobradoForJob(jobId, prismaClient, true);
  } catch (err: any) {
    console.error('[jobs] recalcJobCobradoForInvoice:', err?.message || err);
  }
}

/** SCRUM-2190l · El cobro manual por LOTE: lo mismo que de una en una, pero UNA vez por trabajo aunque varias
 * facturas sean suyas. Si una factura no se puede atar o un trabajo no se recalcula, los demás siguen. */
export async function recalcJobCobradoForInvoices(invoiceIds: number[], prismaClient = prisma): Promise<void> {
  const jobIds = new Set<number>();
  for (const id of invoiceIds) {
    try {
      for (const jobId of await trabajosDeLaFactura(id, prismaClient)) jobIds.add(jobId);
    } catch (err: any) {
      console.error('[jobs] recalcJobCobradoForInvoices:', err?.message || err);
    }
  }
  for (const jobId of jobIds) await recalcJobCobradoForJob(jobId, prismaClient); // captura su propio error
}

/**
 * SCRUM-13: semáforo de cobro derivado (lo pinta SCRUM-11). Regla del brief:
 *   cobrado <= 0                      → 'Pendiente'
 *   0 < cobrado < aceptado            → 'Parcial'
 *   cobrado >= aceptado (aceptado>0)  → 'Pagado' (hasta 0,02 € de menos: SCRUM-1451d)
 */
export type EstadoCobro = 'Pagado' | 'Parcial' | 'Pendiente';

/**
 * SCRUM-1451d · las facturas de un presupuesto partido pueden sumar 1 o 2 céntimos menos que lo aceptado
 * (SCRUM-141): con todas pagadas no queda nada que cobrar. Es el margen que `cobradoDeMas` ya aplica por
 * arriba (`jobCobroHuecos.js`). En céntimos enteros: 3,40 − 3,38 en decimales sueltos pasa de 0,02.
 */
const MARGEN_DE_COBRO_CENTIMOS = 2;

/**
 * SCRUM-363 · EL IMPORTE DE REFERENCIA contra el que se mide el cobro. `null` = **este Trabajo no
 * tiene eje de cobro**, y entonces no se puede afirmar nada sobre su dinero.
 *
 * El orden lo decidió el fundador:
 *   1. el total ACEPTADO, si existe y es > 0;
 *   2. si no, el total FACTURADO, si existe y es > 0;
 *   3. si no hay ninguno, no hay eje.
 *
 * El tercero es el que importa. Antes, sin importe de referencia, un Trabajo cobrado se quedaba
 * en «Parcial» PARA SIEMPRE: el pro cobraba, el dinero entraba, y el Trabajo seguía diciendo que
 * faltaba — y la pestaña «Pagado» no lo enseñaba nunca, así que perseguía un pago que ya tenía.
 * Y no es un caso raro: es el camino nuevo (Trabajos sin presupuesto, SCRUM-51; y la factura
 * suelta de A0 los multiplica).
 *
 * 🔴 SCRUM-2016 p.2 · EL MAYOR, NO EL PRIMERO. Decidido por el fundador (opción A, SCRUM-2016
 * c.23713): con los dos, manda el mayor de lo aceptado y lo facturado. Medido en +qa/46, trabajo 77:
 * aceptado 1,21 €, facturado y cobrado 72,60 € → con «el primero» la ficha decía «Cobrado del todo
 * 1,21 €» y avisaba de un cobro de más que era exactamente lo facturado. El tercer caso no cambia:
 * sin ninguno de los dos, no hay eje. La MISMA regla la aplica la pantalla (`importesDeCobro`,
 * jobCobroHuecos.js), para que la ficha y la lista no se contradigan.
 */
export function importeDeReferencia(aceptado: unknown, facturado?: unknown): number | null {
  let ref: number | null = null;
  const a = Number(aceptado);
  if (Number.isFinite(a) && a > 0) ref = a;
  const f = Number(facturado);
  if (Number.isFinite(f) && f > 0) {
    if (ref === null || f > ref) ref = f;
  }
  return ref;
}

/**
 * El semáforo de cobro. `null` = sin eje: **no se pinta chip**, ni «Parcial» ni «Pendiente».
 *
 * ⚠️ NO se devuelve un estado intermedio ante la duda. «Parcial» es una AFIRMACIÓN sobre el
 * dinero de alguien, y afirmarla sin saber contra qué se compara es justo lo que produjo este
 * defecto. No pintar nada es verdad; pintar «Parcial» no lo es.
 */
export function estadoCobroFor(
  cobrado: number,
  aceptado: number,
  facturado?: number,
): EstadoCobro | null {
  const referencia = importeDeReferencia(aceptado, facturado);
  if (referencia === null) return null;
  const c = Number(cobrado) || 0;
  const faltanCentimos = Math.round(referencia * 100) - Math.round(c * 100);
  if (c > 0 && faltanCentimos <= MARGEN_DE_COBRO_CENTIMOS) return 'Pagado';
  if (c > 0) return 'Parcial';
  return 'Pendiente';
}
