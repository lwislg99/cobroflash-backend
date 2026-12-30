// src/modules/jobs/app/routes/jobs.routes.ts — A13.2/A13.3 (EXT3, JOB-1)
// Lista "Esta semana" + FSM + .ics por trabajo + "Cobrar el resto" (V2: el
// resto JAMÁS se cobra solo — SIEMPRE acción del pro). Merchant-scoped (regla 2).
import { cabeEnColumnaInt } from '../../../../core/validation/enteroDeColumna'; // SCRUM-1379
import { Router } from 'express';
import { prisma } from '../../../../core/db/prisma';
import { Prisma } from '@prisma/client'; // SCRUM-717b: los tipos SALEN del select · SCRUM-2016c: y `Prisma.Decimal`, para sumar
import type { Job } from '@prisma/client'; // SCRUM-717d: sin `select`, la consulta devuelve el MODELO
import { requireRole } from '../../../../core/http/authMiddleware'; // SCRUM-55 (S1: dinero = admin)
import { canalDeWhatsApp } from '../../../../core/contacto/canalDeWhatsApp'; // SCRUM-1171
import { seesOnlyOwnJobs, seesAllJobs, adminOnlyJobField, adminOnlyAlbaranField } from '../../../../core/http/roleCapabilities'; // SCRUM-147 / SCRUM-164 / SCRUM-1712
import { lineasSinValorar, puedeEditarContenido, puedeEditarPrecios, type EstadoParte } from '../../domain/parteTrabajo'; // SCRUM-1908
import { agruparFotosPorParte, destinoDeLaFoto, fotoDelCuerpo, FOTOS_MAX_POR_TRABAJO, MENSAJES_FOTOS_DEL_TRABAJO } from '../../domain/fotosDelParte'; // SCRUM-1938 · SCRUM-1974
import { fotoYaSubida } from '../../domain/fotoDuplicada'; // SCRUM-1974: la misma idempotencia que el parte y el albarán
import { bloquearTrabajoParaHijo, TrabajoDesaparecidoError } from '../../domain/cerrojoDelTrabajo'; // SCRUM-2013
import { trabajoParaElRol, descripcionDelCalendario } from '../../domain/trabajoParaElRol'; // SCRUM-1662 (c.21555)
import { albaranParaElRol } from '../../domain/albaranParaElRol'; // SCRUM-1707 (c.21547 Q2)
import { listExpenses, quoteIdsDelTrabajo } from '../../../expenses/domain/expenses.service'; // SCRUM-370: los gastos de ESTE Trabajo
import { dondeEstanValorados } from '../../../expenses/domain/accesoAlGasto'; // SCRUM-1898b
import { facturableDelTrabajo, type DocumentoQueLaTiene } from '../../domain/facturableDelTrabajo'; // SCRUM-1980 (Fase 1)
import { facturarTrabajo } from '../../../invoicing/domain/facturaDelTrabajo'; // SCRUM-1980 (Fase 2)
import { esSuyoElTrabajo, SELECT_DUENOS } from '../../domain/accesoAlTrabajo'; // SCRUM-1706: los tres ejes, también en `/:id`
import { canTransition, estadoCobroFor, importeDeReferencia, JOB_TIPOS_OPERACION } from '../../domain/job.service';
import { cuentaEnFacturas, facturasPorSuDocumento, juntarFacturas, totalFacturadoDe, type FacturaDelDinero, type FacturaPorDocumento } from '../../domain/facturasPorSuDocumento'; // SCRUM-2015, SCRUM-2139
import { facturasDeAlbaran } from '../../domain/facturasDeAlbaran'; // SCRUM-2016c
import { recordAudit, actorDeRequest, sobreFiscal, flagsFiscalesDe } from '../../../system/audit.service'; // SCRUM-66 · SCRUM-207 · SCRUM-206b
import { resolveBillingPlan, distributeStageAmounts, motivoSinTramo } from '../../../quotes/domain/billingPlan';
import { buildBillingPlanView } from '../../../quotes/domain/billingPlanView'; // SCRUM-34
import { numeroVisibleDelPresupuesto } from '../../../quotes/domain/revision'; // SCRUM-1444c
// SCRUM-195 (rebanada 2): el CRITERIO (orden, cuál se cobra, cuánto queda) vive en su propio
// módulo para que el test use el MISMO y no una copia.
import { primeroConTramoPendiente } from '../../domain/presupuestosDelTrabajo';
import { tramosDelPlan, SELECT_FACTURA_DEL_PLAN } from '../../../quotes/domain/facturasQueValen'; // SCRUM-2195
import { rectificadasEntre, tramoQueToca } from '../../../quotes/domain/facturasQueValen.repo';
import { exigirPlazosVigentes, exigirPlazoVisto, leerPlazoVisto, sonPlazosCambiados } from '../../../quotes/domain/plazosVigentes.repo'; // SCRUM-1986m · 2202f
import { facturasSoltadas } from '../../domain/soltarLoFacturado';
import { dineroDelTrabajo, presupuestoAceptado } from '../../domain/dineroDelTrabajo'; // SCRUM-1355, SCRUM-1365
// SCRUM-651 (T2): el nucleo del Trabajo sin presupuesto, puro y probado sin base.
import { datosDeTrabajoDirecto, filaDeTrabajoDirecto, tituloDeTrabajo, tituloPropioDeTrabajo } from '../../domain/trabajoDirecto';
import { veredictoAlbaranSinPresupuesto } from '../../domain/albaranSinPresupuesto'; // SCRUM-684
import { algunAlbaranDelParteFacturado, partesYaFacturados, precargaDelParte, type PrecargaDelParte } from '../../domain/albaranDesdeParte'; // SCRUM-1740 · 1914
import { datosDeAlbaranDelParte, leerParteParaAlbaran, ParteNoDaAlbaranError, precargaDeEsteParte, reclamarParteParaAlbaran } from '../../domain/albaranDeEsteParte'; // SCRUM-1695
import { sendInvoicePaymentRequest } from '../../../billing/domain/invoiceWhatsApp.service';
import { allocateInvoiceNumber } from '../../../invoicing/domain/invoiceNumber.service';
import { crearFacturaEmitida } from '../../../invoicing/domain/crearFacturaEmitida'; import { formasDePagoACongelar } from '../../../invoicing/domain/formasDePagoACongelar'; // SCRUM-729 · SCRUM-1805
import { congelarCliente } from '../../../invoicing/domain/clienteCongelado'; // SCRUM-729
import { congelarEmisorDesdeFicha } from '../../../invoicing/domain/emisorCongelado'; // SCRUM-665
import { applyVeriFactu } from '../../../invoicing/domain/verifactu.service'; // SCRUM-173
import { allocateAlbaranNumber } from '../../domain/albaranNumber.service';
// SCRUM-358 (H3): el alta de albarán, idempotente.
import {
  normalizarClaveIdempotencia,
  tomarCerrojoDeSerie,
  compararAlta,
  ClaveIdempotenciaReutilizadaError,
  ERROR_CLAVE_REUTILIZADA,
  msgClaveReutilizada,
} from '../../domain/albaranIdempotencia';
// SCRUM-424 (G3): la dirección de la OBRA — el escritor que le faltaba al bloque DÓNDE del rail.
import {
  normalizarJobDireccion,
  albaranesConFirmaQueDependeDelTrabajo,
  ERROR_DIRECCION_SELLADA,
  MSG_DIRECCION_SELLADA,
} from '../../domain/jobDireccion';
// SCRUM-170: derivación del estado de cobro (parcial) — nunca un flag almacenado.
import { estadoCobroAlbaran, facturadoPorLinea, pendientePorLinea } from '../../domain/albaranFacturacion';
import { importePendienteDeFacturar } from '../../domain/importePendienteAlbaran'; // SCRUM-1271
import { normalizarLugarEntrega } from '../../domain/albaranFirmante'; // SCRUM-424
import { emitirRecapitulativas } from '../../domain/recapitulativa.service'; // SCRUM-171a: emisión compartida
// SCRUM-423: el eje de ENTREGA (C6 · SCRUM-305) llega por fin a la pantalla. El cálculo NO se
// toca: esto sólo resuelve sus tres entradas con datos que este serializador ya tiene cargados.
import { entregaDelTrabajo, entregaParaVista, presupuestosQueSeEntregan } from '../../domain/entregaDelTrabajo';
import {
  ALBARAN_MODOS_VALORACION,
  serializeAlbaran,
  validarLineas,

  contarLineasDePresupuesto, // SCRUM-367
  validarConsolidacion,
  groupByRotura,
  type AlbaranModoValoracion,
} from '../../domain/albaran.service';
import { emitInvoice } from '../../../invoicing/domain/invoicing.service'; // SCRUM-17
import { getEmissionMode } from '../../../invoicing/domain/emission.service'; // SCRUM-17: gate fiscal
import { calcVatBreakdown } from '../../../invoicing/domain/vat.service'; // SCRUM-17: total con desglose IVA
import { stageLinesReconciled, grossOfLines, lineasParaFacturar, tieneDescuentoGlobalConVariosIva } from '../../../invoicing/domain/invoiceLines.service'; // SCRUM-141: el total se deriva de las líneas
import { ERROR_DESCUENTO_GLOBAL_VARIOS_IVA, COPY_FACTURAR_CON_DESCUENTO_GLOBAL_VARIOS_IVA } from '../../../quotes/domain/descuentoGlobalConVariosIva'; // SCRUM-887
import { ensureChargeReceiptToken } from '../../../../lib/invoicing';
// SCRUM-728 · la sección crítica de la serie saturada: se traduce a un aviso legible en vez
// de un `internal_error`. NO sube el timeout ni toca el cerrojo.
import { esCerrojoSaturado, cuerpoCerrojoSaturado, ESTADO_CERROJO_SATURADO } from '../../../invoicing/domain/cerrojoSaturado';
import { SEND_FAILURE_MESSAGES, type SendFailureReason } from '../../../../lib/sendOutcome'; // SCRUM-126
import { debeEstarEnLaCadena } from '../../../invoicing/domain/portonDocumento'; // SCRUM-206b
import { sellarTrasEmision } from '../../../invoicing/domain/selladoEstado'; // SCRUM-205
import { envioDelDocumento } from '../../../billing/domain/envioDelDocumento'; // SCRUM-885
import { originalesRectificadas, rectificadasSinCobrar } from '../../../billing/domain/rectificadaEntera'; // SCRUM-2190f
import { llevaLineaAlDiez, METODOS_CON_AVISO_IVA_10 } from '../../../system/invoiceAdmin'; // SCRUM-1804 (cruce S2→S1, solo lectura)
import { exigirLineasFacturables, esErrorSinLineas, ERROR_SIN_LINEAS, COPY_ADMIN_SIN_LINEAS } from '../../../invoicing/domain/lineasFacturables'; // SCRUM-246
import { esErrorGastoYaFacturado, ERROR_GASTO_YA_FACTURADO } from '../../../expenses/domain/gastosYaFacturados'; // SCRUM-2018
import { exigirTiposDeIvaEmitibles } from '../../../../core/validation/tiposIvaEmitibles'; // SCRUM-771
// SCRUM-650 (T1): la asignacion a VARIOS vive en su dominio; aqui no se decide nada de ella.
import {
  normalizarAsignados, principalDe, escribirAsignados, leerAsignados, type ClienteDeAsignacion,
} from '../../domain/asignacionDeTrabajo';
import { cambiosDelTrabajo, historialDelTrabajo } from '../../domain/historialDelTrabajo'; // SCRUM-2046
import { decidirPaso, leerCompanero, type DecisionDePaso } from '../../domain/pasarTrabajo'; // SCRUM-2008
import { filtroDeArchivados } from '../../domain/archivadoTrabajo'; // SCRUM-2127
import { hayOtraVisitaAbierta, instalacionDelTrabajo, loQueFaltaDeLaRevision, MSG_OTRA_VISITA_ABIERTA } from '../../../maintenance/domain/visitaDelTrabajo'; // SCRUM-2198af

const router = Router();

const jobInclude = {
  // SCRUM-590 (CONT-19): el panel decide con esto si ofrece «Recordar pago» (`if
  // (job.customer?.phone)`). Sin `mobile`, a un cliente que sólo tenga móvil —al que SÍ se le
  // puede escribir— se le esconderían los botones.
  customer: { select: { id: true, name: true, phone: true, mobile: true } },
  // quote via relation? Job no tiene relación Prisma declarada — se resuelve a mano
} as const;

// SCRUM-58: selects EXACTOS que ya usaba serializeJob por fila — se extraen para que la
// versión por lote y la de una sola fila no puedan divergir (mismos campos, misma forma).
const QUOTE_SELECT = {
  id: true, quoteNumber: true, total: true, currency: true,
  // SCRUM-1444c · sin la revisión, `numeroVisibleDelPresupuesto` escribiría `#12` a una `.1`: se
  // pide, no se supone 0.
  revision: true,
  // SCRUM-1355 · sin el estado, el serializador no distingue un BORRADOR de un aceptado, y el
  // total de un presupuesto que nadie ha aceptado salía como dinero que le deben al Trabajo.
  status: true,
  paymentTerms: true, customBillingPlan: true, // SCRUM-27: para resolver el plan efectivo
  lines: true, // SCRUM-141: el importe de cada tramo se deriva de las líneas (= lo que se emitirá)
  discountGlobalAmount: true, // SCRUM-887: `lineasParaFacturar` lo exige para decidir si aplica el dto
  // SCRUM-816 · `createdAt` entra porque la escalera de la siguiente acción (`jobNextAction`,
  // nivel 2) pregunta si hay una factura sin pagar de HACE 7 DÍAS O MÁS. Sin la fecha ese nivel
  // no se puede evaluar en la LISTA, y la lista propondría algo distinto del detalle para el
  // mismo Trabajo. Es UN campo más en un `select` que ya viajaba: cero consultas nuevas.
  // SCRUM-2195 · y lo que hace falta para saber si vale y qué tramo ocupa (`type`, además, por SCRUM-2139).
  Invoice: { select: { ...SELECT_FACTURA_DEL_PLAN, createdAt: true } },
} as const;
const CUSTOMER_SELECT = { id: true, name: true, phone: true, mobile: true } as const; // SCRUM-590 (CONT-19)

/**
 * SCRUM-717b · LOS TIPOS DEL LOTE SALEN DEL `select`, NO SE ESCRIBEN A MANO.
 *
 * `Prisma.<Modelo>GetPayload<{ select: typeof X }>` deriva la forma exacta que devuelve la
 * consulta. Escribir el tipo aparte crearía **dos fuentes para el mismo hecho**: el día que alguien
 * añada un campo al `select` y no al tipo, o al revés, el compilador dejaría de saber cuál manda.
 *
 * 🔴 QUÉ DEVUELVE ESTO A LA VIGILANCIA. Hasta hoy `JobRefs` declaraba `Map<number, any>`, y un
 * `any` apaga al compilador: quitar `phone` de `CUSTOMER_SELECT` daba `tsc rc=0` — y el teléfono
 * desaparecía del rail del Trabajo, donde se pinta pulsable para llamar desde la obra. Medido.
 *
 * No se añade ningún guard: se le devuelve al que ya estaba encendido una consulta que no veía.
 */
type QuoteDelLote = Prisma.QuoteGetPayload<{ select: typeof QUOTE_SELECT }>;
/** La segunda consulta pide lo mismo MÁS `jobId` — la pertenencia (SCRUM-195). */
type QuoteDelLoteConJob = Prisma.QuoteGetPayload<{ select: typeof QUOTE_SELECT & { jobId: true } }>;
type ClienteDelLote = Prisma.CustomerGetPayload<{ select: typeof CUSTOMER_SELECT }>;

/**
 * SCRUM-58: resuelve quote + customer + operario de TODOS los jobs de una lista en 3
 * consultas, en vez de 3 por fila (N+1 de SCRUM-22). El detalle (1 job) no lo necesita y
 * sigue por el camino de siempre.
 *
 * La clave del operario incluye el merchantId a propósito: la consulta por fila iba
 * SCOPEADA al merchant del Job (regla 2, tenancy) y el lote tiene que conservar esa
 * semántica exacta — un `id in (...)` a secas resolvería operarios de otro merchant si dos
 * filas trajeran el mismo id.
 */
type JobRefs = {
  quotes: Map<number, QuoteDelLote | QuoteDelLoteConJob>;
  /**
   * SCRUM-195 (rebanada 2) · TODOS los presupuestos de cada Trabajo, precargados en lote.
   *
   * Va en el lote y no en una consulta por fila a propósito: la lista serializa hasta 200
   * Trabajos, y resolver la pertenencia dentro de `serializeJob` habría reintroducido el N+1
   * que SCRUM-58 quitó — medido allí en 2910 ms contra 1270 ms.
   */
  quotesPorJob: Map<number, Array<QuoteDelLote | QuoteDelLoteConJob>>;
  customers: Map<number, ClienteDelLote>;
  operarios: Map<string, { id: number; name: string }>;
  /**
   * SCRUM-727b · QUIÉN EJECUTA, EN PLURAL Y EN LOTE.
   *
   * El detalle ya lo traía; el listado no, y su comentario decía por qué: resolverlo dentro de
   * `serializeJob` sería UNA CONSULTA POR FILA, el N+1 que SCRUM-58 quitó. La objeción era
   * correcta y no se discute — se cumple: esto viaja en el lote, una sola consulta para las 200
   * filas, y `serializeJob` solo LEE de este Map.
   *
   * ⚠️ NO es `operarios`. Ése es la AUTORÍA (quién redactó el presupuesto, congelada en
   * SCRUM-52). Un presupuesto lo redacta uno y lo ejecutan tres; el esquema los declara aparte.
   */
  asignadosPorJob: Map<number, Array<{ id: number; name: string }>>;
  /**
   * ═══ SCRUM-816 · LOS ALBARANES DE CADA TRABAJO, EN LOTE — Y ESTO ES MEDIO TICKET ═══════════
   *
   * 🔴 EL DEFECTO QUE CIERRA. `jobNextAction` —la escalera ÚNICA de SCRUM-366— **no ramifica por
   * el estado del Trabajo**: decide por sus ALBARANES y sus FACTURAS. Y este serializador, el de
   * la LISTA, no mandaba ninguno de los dos: `albaranes` e `invoices` los añadía sólo
   * `serializeJobDetail`. Así que la escalera caía SIEMPRE al nivel 5 y las veinte filas ofrecían
   * `+ Nuevo albarán` — también un Trabajo CERRADO, medido en navegador el 7-sep-2026.
   *
   * Y lo caro no es el botón repetido: es que **la lista y el detalle decían cosas distintas del
   * mismo Trabajo**, que es exactamente el defecto que SCRUM-366 se escribió para cerrar. Su
   * guard pasaba en verde porque comprueba que las dos pantallas LLAMEN a la escalera; nunca que
   * la llamen CON LOS MISMOS DATOS.
   *
   * ⚠️ POR QUÉ EN EL LOTE Y NO DENTRO DEL SERIALIZADOR. Una consulta por fila es el N+1 que
   * SCRUM-58 quitó (2910 ms contra 1270 ms, medido allí) y que su test vigila comparando el
   * conteo con 3 y con 12 Trabajos. Esto es UNA consulta para las 200 filas, el mismo patrón que
   * `asignadosPorJob` justo arriba — copiado, no reinventado.
   *
   * ⚠️ Y NO SON LOS ALBARANES DEL DETALLE. Aquí viajan los DOS campos que lee la escalera (`id` y
   * `estado`); el detalle sigue mandando el documento entero con sus líneas, su facturación y sus
   * pendientes. Se llaman igual porque **son la misma cosa vista por la misma escalera**: si se
   * llamaran distinto, la lista tendría que traducirlos antes de preguntar, y esa traducción
   * sería el segundo sitio por donde las dos pantallas vuelven a separarse.
   */
  albaranesPorJob: Map<number, Array<{ id: number; estado: string }>>;
  /**
   * SCRUM-2015 · LAS FACTURAS QUE LLEGAN AL TRABAJO POR SU PARTE O SU GASTO, en lote. Las de la factura
   * del trabajo (1980) y la del parte (1780c) nacen con `quoteId: null` y no viajaban en `QUOTE_SELECT`:
   * la lista no las veía, y la ficha tampoco. Tres consultas para las 200 filas, no tres por fila.
   */
  facturasPorDocumento: Map<number, FacturaPorDocumento[]>;
  /**
   * SCRUM-2016c · LAS DE ALBARÁN SIN PRESUPUESTO (la parcial y la recapitulativa), en lote y cada una con
   * la parte que es de ese trabajo: una recapitulativa junta albaranes de varios.
   */
  facturasDeAlbaranes: Awaited<ReturnType<typeof facturasDeAlbaran>>;
  /** SCRUM-2195 · las anuladas o rectificadas enteras que ya soltaron sus partes, gastos y albaranes. */
  facturasSoltadas: Awaited<ReturnType<typeof facturasSoltadas>>;
  /** SCRUM-2190j · las facturas que ya no se deben (R1 por el importe entero y sin cobrar): una consulta para toda la lista. */
  rectificadas: Set<number>;
  /** SCRUM-2195 · las rectificadas enteras, TAMBIÉN las cobradas: su tramo vuelve a estar por facturar. */
  rectificadasEnteras: ReadonlySet<number>;
};
const operarioKey = (merchantId: number, operarioId: number) => `${merchantId}:${operarioId}`;

/**
 * SCRUM-717e · CUARTO ESLABON. `jobs` sale de `prisma.job.findMany` SIN `select`, asi que su
 * tipo es el MODELO — el mismo `Job` que ya usa `serializeJob`. No se escribe aparte: dos
 * fuentes para el mismo hecho es lo que este trabajo lleva toda la semana desmontando.
 */
async function loadJobRefs(jobs: Job[]): Promise<JobRefs> {
  const quoteIds = [...new Set(jobs.map((j) => j.quoteId).filter((v): v is number => v != null))];
  const customerIds = [...new Set(jobs.map((j) => j.customerId).filter((v): v is number => v != null))];
  const conOperario = jobs.filter((j) => j.operarioId != null);
  const operarioIds = [...new Set(conOperario.map((j) => j.operarioId as number))];
  const merchantIds = [...new Set(conOperario.map((j) => j.merchantId as number))];

  // SCRUM-195: el sentido NUEVO, en lote. `merchantId` acota la lectura (regla 2).
  const jobIds = jobs.map((j) => j.id).filter((v): v is number => v != null);
  const merchantsDeJobs = [...new Set(jobs.map((j) => j.merchantId).filter((v): v is number => v != null))];

  const [quotes, porJobId, customers, operarios, asignados, albaranes] = await Promise.all([
    quoteIds.length
      ? prisma.quote.findMany({ where: { id: { in: quoteIds } }, select: QUOTE_SELECT })
      : Promise.resolve([]),
    // Los adicionales, y los originales ya backfilleados. El sentido viejo de arriba se
    // mantiene mientras conviven: sin él, un par anterior al backfill perdería su presupuesto
    // en la lista — el mismo fallo que esto viene a cerrar, en la otra ventana.
    jobIds.length && merchantsDeJobs.length
      ? prisma.quote.findMany({
          where: { jobId: { in: jobIds }, merchantId: { in: merchantsDeJobs } },
          select: { ...QUOTE_SELECT, jobId: true },
        })
      : Promise.resolve([]),
    customerIds.length
      ? prisma.customer.findMany({ where: { id: { in: customerIds } }, select: CUSTOMER_SELECT })
      : Promise.resolve([]),
    operarioIds.length
      ? prisma.teamMember.findMany({
          where: { id: { in: operarioIds }, merchantId: { in: merchantIds } },
          select: { id: true, name: true, merchantId: true },
        })
      : Promise.resolve([]),
    // SCRUM-727b · UNA consulta para TODAS las filas: `in` sobre los ids y se agrupa después.
    // 🔴 REGLA 2 aunque la clave ajena ya ate: se acota al merchant de los Trabajos. La FK
    // garantiza que el empleado EXISTE, no que sea de este negocio — es la misma cautela que
    // ya escribió el detalle, y se copia en vez de reinventarla.
    // El `orderBy` no es cosmético: sin él el orden de los nombres lo decide el planificador y
    // la misma fila cambia de aspecto entre dos cargas sin que nadie haya tocado nada.
    jobIds.length && merchantsDeJobs.length
      ? prisma.jobAssignee.findMany({
          where: { jobId: { in: jobIds }, teamMember: { merchantId: { in: merchantsDeJobs } } },
          select: { jobId: true, teamMember: { select: { id: true, name: true } } },
          orderBy: { teamMemberId: 'asc' },
        })
      : Promise.resolve([]),
    // SCRUM-816 · LOS ALBARANES, en la MISMA consulta única. Ver el porqué largo en `JobRefs`.
    // `merchantId` acota la lectura (regla 2) igual que las cuatro de arriba, y el `orderBy` por
    // `createdAt` es el mismo que usa el detalle: la escalera elige el MÁS AVANZADO, así que un
    // orden que cambie entre dos cargas puede cambiar el botón sin que nadie haya tocado nada.
    jobIds.length && merchantsDeJobs.length
      ? prisma.albaran.findMany({
          where: { jobId: { in: jobIds }, merchantId: { in: merchantsDeJobs } },
          select: { id: true, jobId: true, estado: true },
          orderBy: { createdAt: 'asc' },
        })
      : Promise.resolve([]),
  ]);

  const asignadosPorJob: JobRefs['asignadosPorJob'] = new Map();
  for (const a of asignados) {
    const lista = asignadosPorJob.get(a.jobId);
    const quien = { id: a.teamMember.id, name: a.teamMember.name };
    if (lista) lista.push(quien);
    else asignadosPorJob.set(a.jobId, [quien]);
  }

  // SCRUM-816 · se agrupan por Trabajo con el MISMO gesto que los asignados de arriba.
  const albaranesPorJob: JobRefs['albaranesPorJob'] = new Map();
  for (const a of albaranes) {
    if (a.jobId == null) continue;   // un albarán suelto no es de ningún Trabajo
    const lista = albaranesPorJob.get(a.jobId);
    const cual = { id: a.id, estado: a.estado };
    if (lista) lista.push(cual);
    else albaranesPorJob.set(a.jobId, [cual]);
  }

  // Los tipos de los Map internos son los MISMOS que declara `JobRefs`: se escriben una vez.
  const porId: JobRefs['quotes'] = new Map([...quotes, ...porJobId].map((q) => [q.id, q]));
  const quotesPorJob: JobRefs['quotesPorJob'] = new Map();
  for (const j of jobs) {
    const suyos: Array<QuoteDelLote | QuoteDelLoteConJob> = [];
    const vistos = new Set<number>();
    // El ORIGINAL primero: define el alcance base, y ese orden lo usan tanto el detalle como
    // `collect-rest` para ser deterministas (§4 del ticket).
    // 🔴 SCRUM-717e · UNA sola busqueda, y se comprueba EL RESULTADO. Antes era `has()` y
    // luego `get()`: dos consultas al Map para la misma pregunta, y el compilador no puede
    // demostrar que la segunda traiga algo — con `any` eso no se veia y `suyos` podia acabar
    // con un `undefined` dentro. El comportamiento es el mismo (el Map nunca guarda
    // `undefined`), pero ahora lo dice el tipo y no la costumbre.
    const original = j.quoteId != null ? porId.get(j.quoteId) : undefined;
    // Y `original.id` en vez de `j.quoteId as number`: es el MISMO valor —el Map se indexa por
    // `q.id`— y no necesita casteo. Un `as` es una afirmacion sin comprobar, aunque sea inocente.
    if (original) { suyos.push(original); vistos.add(original.id); }
    for (const q of porJobId) {
      if (q.jobId === j.id && !vistos.has(q.id)) { suyos.push(q); vistos.add(q.id); }
    }
    quotesPorJob.set(j.id, suyos);
  }

  // SCRUM-2015 · después de `quotesPorJob`: los gastos históricos (`job_id` NULL) llegan al trabajo por
  // sus presupuestos, y aquí ya se sabe cuáles son los de cada uno.
  const deLosPresupuestos = [...quotesPorJob.values()].flatMap((qs) => qs.flatMap((q) => q.Invoice ?? []));
  const [facturasPorDocumento, facturasDeAlbaranes, rectificadas, rectificadasEnteras] = await Promise.all([
    facturasPorSuDocumento(prisma, jobs.map((j) => ({
      id: j.id, merchantId: j.merchantId, quoteIds: (quotesPorJob.get(j.id) ?? []).map((q) => q.id),
    }))),
    facturasDeAlbaran(prisma, jobs.map((j) => ({ id: j.id, merchantId: j.merchantId }))), // SCRUM-2016c
    merchantsDeJobs.length ? originalesRectificadas(merchantsDeJobs) : Promise.resolve([]), // SCRUM-2190j
    rectificadasEntre(merchantsDeJobs, deLosPresupuestos), // SCRUM-2195
  ]);
  const yaEstan = [facturasPorDocumento, facturasDeAlbaranes].flatMap((m) => [...m.values()].flatMap((fs) => fs.map((f) => f.id)));
  const soltadas = await facturasSoltadas(prisma, jobs.map((j) => ({ id: j.id, merchantId: j.merchantId })), // SCRUM-2195
    new Set([...yaEstan, ...deLosPresupuestos.map((f) => f.id)]));

  return {
    quotes: porId,
    quotesPorJob,
    customers: new Map(customers.map((c) => [c.id, c])),
    operarios: new Map(operarios.map((o) => [operarioKey(o.merchantId, o.id), { id: o.id, name: o.name }])),
    asignadosPorJob,
    albaranesPorJob,
    facturasPorDocumento,
    facturasDeAlbaranes,
    facturasSoltadas: soltadas,
    rectificadas: new Set(rectificadas),
    rectificadasEnteras,
  };
}

/**
 * SCRUM-195 (rebanada 2) · LOS PRESUPUESTOS DE UN TRABAJO, para el camino de LECTURA.
 *
 * Con `refs` sale del lote (lista); sin él consulta, que es lo que hacen el detalle y el update.
 * Devuelve el ORIGINAL primero y los adicionales después, por id: el orden es parte del
 * contrato — de él dependen el título, el plan base y a qué presupuesto va el siguiente tramo.
 *
 * Los DOS sentidos siguen vivos (paso 1: `Job.quoteId` no se retira). El nuevo responde por
 * `Quote.jobId`; el viejo cubre los pares que aún no tiene el backfill.
 */
/**
 * SCRUM-717b · SEGUNDO ESLABON. Tipar `JobRefs` no basta: si esta funcion devuelve `any[]`, el
 * valor sale del Map tipado y vuelve a `any` en el mismo gesto. La frontera no se cierra, se
 * MUEVE — medido: con `JobRefs` tipado y esto en `any[]`, quitar `currency` de `QUOTE_SELECT`
 * seguia dando `tsc rc=0`.
 */
async function quotesDeJob(job: any, refs?: JobRefs): Promise<Array<QuoteDelLote | QuoteDelLoteConJob>> {
  if (refs) return refs.quotesPorJob.get(job.id) ?? [];

  const [original, porJob] = await Promise.all([
    job.quoteId != null
      ? prisma.quote.findUnique({ where: { id: job.quoteId }, select: QUOTE_SELECT })
      : Promise.resolve(null),
    prisma.quote.findMany({
      where: { jobId: job.id, merchantId: job.merchantId }, // regla 2
      select: { ...QUOTE_SELECT, jobId: true },
    }),
  ]);

  const salida: Array<QuoteDelLote | QuoteDelLoteConJob> = [];
  const vistos = new Set<number>();
  if (original) { salida.push(original); vistos.add(original.id); }
  for (const q of porJob) if (!vistos.has(q.id)) { salida.push(q); vistos.add(q.id); }
  return salida;
}

/**
 * SCRUM-1671 · lo que la ficha pide de cada PARTE del trabajo. SCRUM-2015 · y de aquí sale también
 * qué facturas marcan esos partes (`invoiceId`).
 */
const SELECT_PARTE_DE_LA_FICHA = { id: true, numero: true, fecha: true, estado: true, invoiceId: true, lineas: true } as const;
type ParteDeLaFicha = Prisma.ParteTrabajoGetPayload<{ select: typeof SELECT_PARTE_DE_LA_FICHA }>;

/**
 * SCRUM-2015 · LOS PARTES DE UN TRABAJO, LEÍDOS UNA VEZ POR PETICIÓN.
 *
 * Los necesitan dos piezas de la misma respuesta: `serializeJob`, para saber qué facturas marcan (el
 * dinero del trabajo se calcula ahí y solo ahí, SCRUM-363), y `serializeJobDetail`, para pintarlos
 * (SCRUM-1671, que fija UNA consulta). El detalle no puede pasárselos al serializador —su primera
 * línea es `const base = await serializeJob(job)`, y eso es lo que SCRUM-363 vigila—, así que la
 * lectura se guarda por el OBJETO `job` de la petición: la segunda pieza recibe la misma promesa.
 *
 * ⚠️ La clave es el objeto, no el id, y por eso no cruza peticiones: cada una lee su `job` de la base
 * y es un objeto nuevo; un `WeakMap` lo suelta con él. Nada escribe partes entre las dos lecturas.
 */
const partesPorPeticion = new WeakMap<object, Promise<ParteDeLaFicha[]>>();
function partesDelTrabajo(job: { id: number; merchantId: number }): Promise<ParteDeLaFicha[]> {
  let leidos = partesPorPeticion.get(job);
  if (!leidos) {
    leidos = prisma.parteTrabajo.findMany({
      where: { merchantId: job.merchantId, jobId: job.id }, // regla 2
      orderBy: [{ fecha: 'desc' }, { id: 'desc' }],
      select: SELECT_PARTE_DE_LA_FICHA,
    });
    partesPorPeticion.set(job, leidos);
  }
  return leidos;
}

/**
 * SCRUM-2190j · LAS QUE YA NO SE DEBEN (R1 por el importe entero y sin cobrar), PREGUNTADO UNA VEZ POR PETICIÓN:
 * lo necesitan `serializeJob` y `serializeJobDetail`. El mismo gesto que `partesDelTrabajo`, y por lo mismo.
 */
const rectificadasPorPeticion = new WeakMap<object, Promise<Set<number>>>();
function rectificadasDelTrabajo(job: { merchantId: number }): Promise<Set<number>> {
  let leidas = rectificadasPorPeticion.get(job);
  if (!leidas) {
    leidas = rectificadasSinCobrar([job.merchantId]).then((parejas) => new Set(parejas.map((p) => p.originalId)));
    rectificadasPorPeticion.set(job, leidas);
  }
  return leidas;
}

/**
 * SCRUM-717d · TERCER ESLABON. `job` era `any`, y no porque faltara de donde sacar el tipo:
 * medido, las CINCO consultas que alimentan a los dos serializadores no llevan `select`
 * explicito — ninguna. Y sin `select` Prisma devuelve el MODELO ENTERO, cuyo tipo ya existe
 * generado. No habia nada que derivar porque el tipo estaba escrito desde el principio.
 */
async function serializeJob(job: Job, refs?: JobRefs) {
  // SCRUM-58: con `refs` (lista) se lee del lote; sin él (detalle, update) se consulta como
  // siempre. Mismos selects en ambas ramas — ver QUOTE_SELECT/CUSTOMER_SELECT.
  // SCRUM-195 (rebanada 2): el Trabajo puede tener VARIOS presupuestos. `quote` sigue siendo el
  // ORIGINAL —define el alcance base, el título y la moneda—, pero el DINERO ya no se lee solo
  // de él: ver `remaining` abajo.
  const todosLosQuotes = await quotesDeJob(job, refs);
  const quote = todosLosQuotes[0] ?? null;
  const customer = refs
    ? refs.customers.get(job.customerId) ?? null
    : await prisma.customer.findUnique({ where: { id: job.customerId }, select: CUSTOMER_SELECT });
  // SCRUM-22 (read-path): autoría del operario. Resuelve el TeamMember de la Parte S1
  // por operarioId, SCOPEADO al merchant del Job (regla 2, tenancy). null = propietario.
  const operario = job.operarioId
    ? refs
      ? refs.operarios.get(operarioKey(job.merchantId, job.operarioId)) ?? null
      : await prisma.teamMember.findFirst({
          where: { id: job.operarioId, merchantId: job.merchantId },
          select: { id: true, name: true },
        })
    : null;

  // ── SCRUM-727b · QUIÉN EJECUTA, TAMBIÉN EN LA LISTA ─────────────────────────────────────
  //
  // 🔴 POR QUÉ NO VALE `assignedUserId`, QUE YA VIAJABA. Es el espejo del PRIMER asignado
  // (`asignacionDeTrabajo.ts`: la columna escalar «solo sabe guardar uno»). Un Trabajo con tres
  // técnicos que enseña uno **no está incompleto: está mintiendo con cara de estar bien**, y el
  // jefe no tiene forma de notarlo. Por eso la fila lee de aquí y no de allí.
  //
  // `assignedUserId` NO se toca ni se retira: esto es ADITIVO y quien lo consuma hoy sigue igual.
  //
  // Con lote (la lista) se LEE del Map — una consulta para las 200 filas. Sin lote es un Trabajo
  // suelto y una consulta es lo correcto: es el mismo patrón que usa `operario` cuatro líneas
  // arriba, copiado y no reinventado.
  const asignados = refs
    ? refs.asignadosPorJob.get(job.id) ?? []
    : (
        await prisma.jobAssignee.findMany({
          where: { jobId: job.id, teamMember: { merchantId: job.merchantId } },
          select: { teamMember: { select: { id: true, name: true } } },
          orderBy: { teamMemberId: 'asc' },
        })
      ).map((a) => ({ id: a.teamMember.id, name: a.teamMember.name }));

  // ── SCRUM-816 · LO QUE LEE LA ESCALERA, TAMBIÉN EN LA LISTA ─────────────────────────────
  //
  // Los dos campos por los que `jobNextAction` decide y que este serializador NO mandaba. El
  // porqué largo está en `JobRefs.albaranesPorJob`; aquí sólo la mecánica, que es la misma que
  // la de `asignados` de arriba: con lote se LEE del Map, sin lote se consulta (un Trabajo
  // suelto, una consulta).
  //
  // El detalle SOBRESCRIBE los dos con su versión completa (`{ ...base, invoices, albaranes }`),
  // así que esto no le cambia ni un campo: lo comprueba `scrum816-la-lista-no-miente`.
  const albaranes = refs
    ? refs.albaranesPorJob.get(job.id) ?? []
    : (
        await prisma.albaran.findMany({
          where: { jobId: job.id, merchantId: job.merchantId },   // regla 2
          select: { id: true, estado: true },
          orderBy: { createdAt: 'asc' },
        })
      );

  // 🔴 LAS DE PRESUPUESTO NO CUESTAN NI UNA CONSULTA: `todosLosQuotes` ya las trae dentro
  // (`QUOTE_SELECT.Invoice`), porque el importe de referencia las necesitaba desde SCRUM-363. Lo
  // único que faltaba era `createdAt`, un campo en un `select` que ya viajaba. (Las que llegan por
  // parte o gasto sí cuestan: ver SCRUM-2015 justo abajo.)
  //
  // Se aplanan igual que en el detalle —todas las de todos los presupuestos del Trabajo, por
  // fecha— porque omitir las de un adicional volvería a hacer que las dos pantallas contesten
  // distinto, que es el defecto entero de este ticket.
  //
  // 🔴 SCRUM-2015 · Y LAS QUE NO VIENEN DE UN PRESUPUESTO. La factura del trabajo (1980) y la del
  // parte (1780c) nacen con `quoteId: null`; al trabajo las atan su parte o su gasto. Medido en
  // +qa/46: la F260006 de 72,60 € no salía en la ficha del trabajo 77. Con lote (la lista) se leen
  // del Map; sin lote, se leen aquí, con los partes de la petición (`partesDelTrabajo`).
  // `juntarFacturas`: una vez cada una aunque llegue por dos caminos, y por fecha.
  const facturasPorDocumento = refs
    ? refs.facturasPorDocumento.get(job.id) ?? []
    : (await facturasPorSuDocumento(
        prisma,
        [{ id: job.id, merchantId: job.merchantId, quoteIds: todosLosQuotes.map((q) => q.id) }],
        await partesDelTrabajo(job),
      )).get(job.id) ?? [];
  // 🔴 SCRUM-2016c · Y LAS DE ALBARÁN SIN PRESUPUESTO (opción A del fundador, SCRUM-2016 c.23713): la
  // parcial y la recapitulativa, con lo que es de ESTE trabajo. Van las ÚLTIMAS: la que además llegue por
  // su presupuesto o su documento ya está entera, y `juntarFacturas` se queda con la primera.
  const facturasDeAlbaranes = (refs
    ? refs.facturasDeAlbaranes
    : await facturasDeAlbaran(prisma, [{ id: job.id, merchantId: job.merchantId }])).get(job.id) ?? [];
  const facturasDePresupuesto = todosLosQuotes.flatMap((q) => q.Invoice ?? []);
  const facturasDelTrabajo = juntarFacturas<FacturaDelDinero>(facturasDePresupuesto, facturasPorDocumento, facturasDeAlbaranes);
  // SCRUM-2195 · y las viejas que soltaron lo suyo, SOLO para enseñarlas: no entran en ninguna suma de abajo.
  const soltadas = (refs
    ? refs.facturasSoltadas
    : await facturasSoltadas(prisma, [{ id: job.id, merchantId: job.merchantId }], new Set(facturasDelTrabajo.map((f) => f.id)))).get(job.id) ?? [];
  const facturasQueSeEnsenan = juntarFacturas<FacturaDelDinero>(facturasDelTrabajo, soltadas);
  // SCRUM-2190j · las que ya no se deben. Con lote (la lista) se LEE del Set; sin él se pregunta aquí, y solo si
  // queda alguna sin cobrar: la regla no mira las cobradas (SCRUM-2190f).
  const todasCobradas = facturasQueSeEnsenan.every((inv) => inv.status === 'paid');
  const yaNoSeDeben = refs ? refs.rectificadas : todasCobradas ? new Set<number>() : await rectificadasDelTrabajo(job);
  const rectificadasEnteras = refs ? refs.rectificadasEnteras : await rectificadasEntre(job.merchantId, facturasDePresupuesto); // SCRUM-2195
  const invoices = facturasQueSeEnsenan.map((inv) => ({
    id: inv.id, status: inv.status, createdAt: inv.createdAt,
    rectificadaPorElTotal: yaNoSeDeben.has(inv.id), // SCRUM-2190j
    ...(inv.parteDelTrabajo != null ? { parteDelTrabajo: Number(inv.parteDelTrabajo) } : {}), // SCRUM-2016c
  }));

  // A13.3: ¿queda tramo pendiente? (plan según paymentTerms vs facturas emitidas)
  let remaining: { amount: number; currency: string } | null = null;
  let planView: ReturnType<typeof buildBillingPlanView> | null = null; // SCRUM-34
  // ── SCRUM-1355 · SÓLO ES DINERO LO QUE EL CLIENTE HA ACEPTADO ────────────────────────────
  //
  // `todosLosQuotes` trae los presupuestos del Trabajo del estado que sean: también un BORRADOR
  // colgado con `job_id` (SCRUM-1274). Hasta hoy su total salía como importe aceptado, como chip,
  // como importe de referencia, como pendiente y como siguiente tramo — medido en producción: un
  // Trabajo sin aceptar nada decía que le debían 121 €.
  //
  // 🔴 Las cinco salidas leen de `dinero`, y NINGUNA de `quote.total`: el criterio vive en un
  // solo sitio (`dineroDelTrabajo`) porque arreglarlas una a una deja las demás mintiendo. Lo
  // vigila `tests/scrum1355-borrador-no-es-deuda`.
  //
  // `quote` (el primero) sigue titulando el Trabajo y viajando en `quote:` — eso es el DOCUMENTO,
  // no una afirmación sobre lo que se debe. Y lo FACTURADO sigue saliendo de todos: una factura
  // emitida es un hecho, esté como esté su presupuesto (SCRUM-363).
  const dinero = dineroDelTrabajo({
    totalAceptadoGuardado: job.totalAceptado,
    quotes: todosLosQuotes,
    resolverPlan: resolveBillingPlan,
    rectificadas: rectificadasEnteras, // SCRUM-2195
  });
  if (dinero.aceptados.length > 0) {
    // SCRUM-195 (rebanada 2) · `remaining` SUMA TODOS los presupuestos del Trabajo.
    //
    // EL FALLO QUE CIERRA: antes salía solo del original, así que un adicional aceptado y no
    // cobrado NO aparecía en «pendiente». El pro veía menos deuda de la que tiene — dinero
    // visible que no aparece, y sin ningún error.
    //
    // Cada presupuesto tiene su PROPIO plan (decisión 5 del ticket: el plan del extra es
    // independiente), así que lo correcto es sumar los restos, no recalcular un plan conjunto.
    const pendiente = dinero.restante;
    if (pendiente > 0) {
      remaining = { amount: Math.round(pendiente * 100) / 100, currency: dinero.aceptados[0].currency };
    }
  }
  if (dinero.quoteDelPlan) {
    // SCRUM-34: siguiente tramo + pendientes por el MISMO conteo que collect-rest (plan[emitted]).
    // ⚠️ `planView` sigue siendo el del ORIGINAL a propósito: es la vista del plan BASE, y
    // enseñar los planes de los adicionales es timeline multi-documento — rebanada 3, con su
    // microcopy. Lo que NO puede seguir mintiendo hoy es el importe pendiente, y ése ya suma.
    planView = buildBillingPlanView(dinero.quoteDelPlan, tramosDelPlan(dinero.quoteDelPlan, dinero.quoteDelPlan.Invoice, rectificadasEnteras).ocupados);
  }

  // SCRUM-2202f · el plazo que facturaría «Cobrar el resto», elegido como lo elige la ruta. La pantalla lo devuelve al pulsar.
  const porCobrar = primeroConTramoPendiente(dinero.aceptados, job.quoteId, resolveBillingPlan, rectificadasEnteras);
  const suTramo = porCobrar && buildBillingPlanView(porCobrar, tramosDelPlan(porCobrar, porCobrar.Invoice, rectificadasEnteras).ocupados).nextStage;

  return {
    id: job.id,
    status: job.status,
    scheduledAt: job.scheduledAt,
    assignedUserId: job.assignedUserId,
    notes: job.notes,
    // SCRUM-1662 · «Qué hay que hacer»: la tarea del trabajo, que el operario SÍ ve (no es `notes`).
    // `null` en los trabajos anteriores: no se copia nada de `notes`, que se escribieron como privadas.
    queHayQueHacer: job.queHayQueHacer ?? null,
    createdAt: job.createdAt,
    archivedAt: job.archivedAt ?? null, // SCRUM-2127: null = no archivado
    // SCRUM-10: campos del contenedor "Trabajo". Fallback a derivado para Jobs
    // anteriores (titulo/totalAceptado null) → sin cambiar el comportamiento visible.
    // 🔴 SCRUM-651 · el CRITERIO del titulo vive en `tituloDeTrabajo`, no aqui: en linea solo se
    // podia vigilar comparando texto, y un guard asi pasa en verde en cuanto alguien reescribe la
    // expresion sin cambiar el defecto. Medido en su tanda de rojos.
    titulo: tituloDeTrabajo({ titulo: job.titulo, customer, jobId: job.id }),
    // SCRUM-917d · aditivo: el nombre que puso el profesional, sin derivar (null si no hay). La
    // lista ya pinta el cliente aparte y con `titulo` a secas lo repetía.
    tituloPropio: tituloPropioDeTrabajo(job),
    direccion: job.direccion ?? null,
    totalAceptado: dinero.totalAceptado, // SCRUM-1355: null si nadie ha aceptado nada
    totalCobrado: Number(job.totalCobrado ?? 0),
    // SCRUM-2032 · lo facturado, que ya se calcula para el eje de abajo: la lista lo necesita para decir
    // cuánto de «Por cobrar» está en facturas. Al operario no le llega (`trabajoParaElRol`).
    totalFacturado: totalFacturadoDe(facturasDelTrabajo.filter(cuentaEnFacturas)),
    // SCRUM-13: semáforo de cobro derivado (SCRUM-11 lo pinta; aquí NO se hace UI).
    // totalCobrado lo materializa recalcJobCobradoForCharge en los webhooks de pago.
    // SCRUM-363 · el eje de cobro puede NO existir, y entonces esto vale `null` y no se pinta
    // chip. El importe FACTURADO es el segundo candidato del orden decidido: sale de las facturas
    // de los presupuestos del Trabajo, que ya están resueltas aquí — sin consulta nueva.
    estadoCobro: estadoCobroFor(
      Number(job.totalCobrado ?? 0),
      dinero.totalAceptado ?? 0,
      totalFacturadoDe(facturasDelTrabajo), // SCRUM-2016b (chip): todas las que el cobrado ve (ver `totalFacturadoDe`)
    ),
    // SCRUM-363 · el EJE, explícito. Viaja para que la interfaz no vuelva a derivarlo por su
    // cuenta: el listado decidía si pintar el chip con `aceptado > 0`, que era un SEGUNDO
    // criterio — y en cuanto el eje puede venir de lo facturado, los dos dejan de coincidir y el
    // mismo Trabajo sale «Pagado» en el detalle y sin chip en la lista. `null` = sin eje.
    importeReferencia: importeDeReferencia(
      dinero.totalAceptado ?? 0,
      totalFacturadoDe(facturasDelTrabajo), // SCRUM-2016b: el eje
    ),
    customer,
    // SCRUM-22: autoría del operario (creador del presupuesto, congelada en SCRUM-52).
    // operarioId crudo (paridad con assignedUserId) + operario resuelto para pintar el nombre.
    // La UI del detalle/timeline la consume aparte (jobDetailView.js, carril de Javier).
    operarioId: job.operarioId ?? null,
    operario: operario ? { id: operario.id, name: operario.name } : null,
    // SCRUM-727b · quién EJECUTA, en plural. Va al lado de `assignedUserId`, que se queda.
    asignados,
    // SCRUM-66 (TRABAJO-4): tipo de operación fiscal (default para Jobs previos al campo).
    // El motor que lo respeta es SCRUM-17; aquí solo se lee/edita en el detalle.
    tipoOperacion: job.tipoOperacion ?? 'TRABAJO_UNICO',
    // SCRUM-1670 · el TIPO DE INTERVENCIÓN (SCRUM-651), que NO es `tipoOperacion`: aquél es la bandera
    // fiscal de arriba; éste, la clase de trabajo que eligió el profesional al crearlo. Se guardaba en
    // `jobs.tipo_intervencion` y ninguna respuesta lo devolvía. `null` = no consta: SIN valor por defecto.
    tipoIntervencion: job.tipoIntervencion ?? null,
    quote: quote
      ? { id: quote.id, number: quote.quoteNumber ?? quote.id,
          numeroVisible: numeroVisibleDelPresupuesto(quote), // SCRUM-1444c: el número HECHO; `number` sigue mientras S2 migra
          total: Number(quote.total), currency: quote.currency, paymentTerms: quote.paymentTerms }
      : null,
    remaining, // null = nada pendiente de facturar
    // SCRUM-34: para el label honesto del CTA (siguiente tramo vs resto). remaining NO cambia.
    nextStage: planView?.nextStage
      ? { label: planView.nextStage.label, amount: planView.nextStage.amount, currency: planView.nextStage.currency }
      : null,
    siguienteCobro: porCobrar && suTramo ? { quoteId: porCobrar.id, tramo: suTramo.index, importe: suTramo.amount } : null, // SCRUM-2202f
    pendingStagesCount: planView?.pendingStagesCount ?? 0,
    hasCustomPlan: planView?.hasCustomPlan ?? false,
    // SCRUM-816 · los dos que le faltaban a la escalera. El detalle los sobrescribe con su
    // versión completa; para la lista éstos son los que hacen que su respuesta y la del detalle
    // dejen de ser dos.
    albaranes,
    invoices,
  };
}

/**
 * Lo que la FICHA pide de cada factura del trabajo. SCRUM-2015 · sacado a una constante porque ahora
 * se pide por DOS sitios —dentro de los presupuestos y, para las que llegan por parte o gasto, por
 * id— y dos `select` escritos a mano divergen: la fila que perdiera un campo saldría sin él solo para
 * unas facturas, sin error.
 */
const SELECT_FACTURA_DE_LA_FICHA = {
  id: true, number: true, total: true, currency: true, createdAt: true,
  pdfUrl: true, type: true, status: true, paidAt: true, chargeId: true, stageLabel: true, // SCRUM-27
  // SCRUM-319 (G4): el vínculo de la rectificativa con su original. Ya existía en el
  // modelo (`rectifies_id`, relación "Rectification") y NO llegaba a la pantalla del
  // Trabajo. Aditivo y de solo lectura: sin él la rectificativa se pinta como una fila
  // suelta que no dice a qué factura corrige, que es legalmente ilegible.
  rectifiesId: true,
  lines: true, // SCRUM-1804: solo para `conIvaAlDiez`; NO viaja a la pantalla
} as const;
type FacturaDeLaFicha = Prisma.InvoiceGetPayload<{ select: typeof SELECT_FACTURA_DE_LA_FICHA }>;

// SCRUM-12: serializer del DETALLE (aditivo, solo lectura). Reutiliza serializeJob(job)
// para la base y AÑADE invoices[] + charge anidados, espejando la forma de
// getQuoteDetailAdmin (quoteAdmin.ts:141-160) con su PROPIO fetch (Job 1:1 Quote vía
// Job.quoteId; NO acopla a getQuoteDetailAdmin). GAP CERRADO: cada invoice expone
// status/paidAt/payToken (semáforo por tramo + link /pay/invoice/:token, SCRUM-85).
/**
 * SCRUM-717d · ESTE SE QUEDA EN `any`, Y NO ES UN OLVIDO. `scrum363-eje-de-cobro` fija POR TEXTO
 * la firma de esta funcion —`serializeJobDetail(job: any)`— para exigir que el detalle DELEGUE en
 * el serializer del listado. Tiparlo hace caer ese guard SIN QUE LA PROPIEDAD SE HAYA ROTO: la
 * delegacion sigue ahi. Reanclarlo es de otro carril (regla 9) y esta reportado.
 *
 * `job` le llega de las mismas consultas SIN `select` que a `serializeJob`, asi que el tipo es
 * el mismo `Job` el dia que su guard deje de fijar la forma.
 */
async function serializeJobDetail(job: any) {
  const base = await serializeJob(job);
  // SCRUM-12 (decisión 2): el detalle expone customer.email (fallback de correo del
  // "Reenviar por WhatsApp"). Aditivo, solo lectura; Customer.email ya existe (no es schema).
  // SCRUM-292 (A1): y `taxId`, para que la revisión ANTES de emitir sepa si falta el NIF. Aditivo y
  // de solo lectura, igual que el email: `Customer.taxId` ya existe y ya se edita desde la ficha.
  // No toca el camino de emisión (regla 38) — el tipo de factura lo sigue derivando quien lo
  // derivaba; esto solo permite preguntar por el dato que falta ANTES de llegar ahí.
  // SCRUM-982: y `notes`, la nota del cliente («timbre roto, llamar al móvil»), para el bloque
  // CLIENTE del rail: el que llega a la puerta la lee donde mira al llegar. Va AQUÍ y no en
  // `CUSTOMER_SELECT` a propósito: ése alimenta la LISTA (hasta 200 filas) y nada la pinta allí —
  // texto libre viajando a cambio de nada—. Este serializador no se exporta y su router sólo se
  // monta bajo `/admin` (lo vigila `tests/scrum982-la-nota-del-cliente-en-el-trabajo`).
  let customer: any = base.customer;
  if (customer && job.customerId) {
    const c = await prisma.customer.findUnique({
      where: { id: job.customerId },
      select: {
        email: true,
        taxId: true,
        notes: true,
      },
    });
    customer = { ...customer, email: c?.email ?? null, taxId: c?.taxId ?? null, notes: c?.notes ?? null };
  }
  // SCRUM-1171 · el número al que el botón «💬 WhatsApp» del bloque Cliente escribe, RESUELTO aquí
  // con `canalDeWhatsApp` —la misma función que usa el envío—, no los dos números para que la
  // pantalla elija: el botón tiene que escribir a donde YaQu envía (dos copias del criterio
  // divergen, SCRUM-1147). `null` = no hay número. Llamar (📞) NO pasa por aquí: el front ya tiene
  // su implementación (`contactoDelCliente`, SCRUM-1032) y nadie llama desde el servidor.
  if (customer) customer = { ...customer, numeroWhatsApp: canalDeWhatsApp(customer) || null };
  // ── SCRUM-650 (T1) · QUIÉN EJECUTA, EN PLURAL ────────────────────────────────────────────
  //
  // El parte de papel de Tecnosel escribe «Israel, Miguel y Jesús.L» en el campo «Técnico». La
  // tabla `job_assignees` ya lo guarda y el PATCH ya lo escribe; sin esto, la pantalla solo podía
  // pintar UNO (`assignedUserId`, que es el principal) y el jefe no tenía cómo ver a los otros dos.
  //
  // ⚠️ ESTO NO ES `operarioId`. `base.operario` es la AUTORÍA —quién redactó el presupuesto,
  // congelada al aceptarlo (SCRUM-52)— y viaja aparte, como hasta hoy. Son dos ideas distintas y
  // el esquema las declara aparte: un presupuesto lo redacta uno y lo ejecutan tres.
  //
  // Va en el DETALLE y no en `serializeJob`: el listado llama al serializador POR FILA y esto
  // sería una consulta por Trabajo (el N+1 que SCRUM-58 vino a quitar). El detalle es una sola.
  //
  // 🔴 REGLA 2 aunque la clave ajena ya ate: se filtra por el merchant del Trabajo. La FK
  // garantiza que el empleado EXISTE, no que sea de este negocio.
  const asignadosRaw = await prisma.jobAssignee.findMany({
    where: { jobId: job.id, teamMember: { merchantId: job.merchantId } },
    select: { teamMember: { select: { id: true, name: true } } },
    orderBy: { teamMemberId: 'asc' },
  });
  const asignados = asignadosRaw.map((a) => ({ id: a.teamMember.id, name: a.teamMember.name }));

  // SCRUM-14 (ADITIVO): albaranes del Trabajo para la sección "Albaranes" y el timeline de
  // Documentos. Documento NO fiscal — nada de importes. SCRUM-22: la autoría del Trabajo se
  // propaga a sus documentos (albarán), derivada de Job.operarioId ya resuelto en base.
  // SCRUM-51: los albaranes son del Trabajo (Job-owned vía jobId), INDEPENDIENTES del quote →
  // se cargan SIEMPRE, también para un Job manual sin quoteId (antes el early-return del quote
  // los dejaba invisibles en el detalle — bug latente de datos "desaparecidos").
  const albaranesRaw = await prisma.albaran.findMany({
    where: { merchantId: job.merchantId, jobId: job.id },
    orderBy: { createdAt: 'asc' },
  });
  // SCRUM-170: el estado de cobro y lo pendiente por línea se DERIVAN del libro de líneas
  // facturadas — ninguna columna los guarda. UN solo `findMany` para todos los albaranes del
  // Trabajo (patrón de SCRUM-58: un lote, no una consulta por fila).
  const libroJob = albaranesRaw.length
    ? await prisma.albaranLineaFacturada.findMany({
        where: { merchantId: job.merchantId, albaranId: { in: albaranesRaw.map((a) => a.id) } },
        select: { albaranId: true, lineaIndex: true, cantidad: true, invoiceId: true },
      })
    : [];
  const albaranes = albaranesRaw.map((a) => {
    const facturado = facturadoPorLinea(libroJob.filter((f) => f.albaranId === a.id));
    const lineas = (Array.isArray(a.lineas) ? a.lineas : []) as any[];
    const pendientes = pendientePorLinea(lineas, facturado);
    return {
      ...serializeAlbaran(a),
      operario: base.operario,
      // `facturado` (invoiceId != null) sigue intacto en serializeAlbaran; esto lo COMPLETA con
      // los tres valores derivados: sin_facturar | parcial | facturado.
      //
      // ⚠️ SCRUM-372 · SE LLAMA IGUAL QUE EN EL DETALLE DEL ALBARÁN, Y ES EL PUNTO DEL TICKET.
      // Antes salía de aquí como `estadoCobro` y de `albaranes.routes.ts:575` como
      // `estadoFacturacion`, siendo la MISMA llamada. Y `estadoCobro` ya nombra otra cosa en este
      // mismo endpoint: el cobro del TRABAJO (`Pagado`/`Parcial`/`Pendiente`, línea 253).
      estadoFacturacion: estadoCobroAlbaran(lineas, facturado, a.invoiceId != null),
      pendientes,
      // SCRUM-1271 · el IMPORTE que queda por facturar, del mismo libro y con la misma aritmética
      // que `totales.total`. Tras una parcial, «X entregados sin facturar» contaba el albarán
      // ENTERO. `null` sin valorar; `0` facturado entero. Lo suma `jobCobroHuecos.js`.
      importePendienteDeFacturar: importePendienteDeFacturar({
        lineas, pendientes, modoValoracion: a.modoValoracion, facturadoEntero: a.invoiceId != null,
      }),
    };
  });

  // SCRUM-1671 (PILOTO-1) · LOS PARTES DEL TRABAJO. Medido el 10-nov en yaqu.app: el parte
  // PT-2026-005 firmado con `jobId: 79` y la ficha del trabajo #79 diciendo «Aún no hay
  // documentos», porque este detalle no los pedía. Como los albaranes, son del Trabajo (`jobId`)
  // y no del presupuesto: se cargan SIEMPRE y viajan por las DOS salidas. Lo que viaja es lo mismo
  // que pinta la ficha del cliente (`historialDelCliente.ts`): id, número, fecha y estado — el
  // contenido del parte se lee en su propia ruta. 🔴 Regla 2: merchant Y trabajo en el `where`.
  //
  // SCRUM-1908 (Hotfix del piloto) · Y LO QUE LA FILA NECESITA PARA OFRECER «+ Nueva factura». Medido
  // por S3 en yaqu.app el 2-dic: la fila se pinta con estos datos y la puerta fail-closed del botón
  // (1780 nº18 B, `partePuedeFacturarse`) pide CUATRO datos que este detalle no mandaba: los dos
  // candados resueltos (`puedeEditarContenido`, `puedeEditarPrecios`, como los sirve el serializador
  // del parte) y `invoiceId` + `sinValorar` (1780i). Los candados salen de las MISMAS funciones de
  // dominio; `sinValorar`, de la MISMA regla (`lineasSinValorar`). Las `lineas` se piden SOLO para
  // derivarlo y NO viajan: la fila se escribe campo a campo. Al técnico, `trabajoParaElRol` le quita
  // `invoiceId` y `sinValorar`, como hace la lista de partes con él (1780i, `datosDeOficina`).
  //
  // SCRUM-2015 · la consulta es la de `partesDelTrabajo`: `serializeJob` ya la hizo para ver qué
  // facturas marcan estos partes, y aquí se recibe la MISMA promesa (una consulta, SCRUM-1671).
  // SCRUM-1695 · el albarán de un parte cuelga de SU trabajo, así que basta con los ya leídos arriba.
  const conAlbaran = new Set(albaranesRaw.map((a) => a.parteId));
  const partes = (await partesDelTrabajo(job)).map((p) => ({
    id: p.id, numero: p.numero, fecha: p.fecha, estado: p.estado,
    puedeEditarContenido: puedeEditarContenido(p.estado as EstadoParte),
    puedeEditarPrecios: puedeEditarPrecios(p.estado as EstadoParte, p.invoiceId, conAlbaran.has(p.id)), // SCRUM-2141
    invoiceId: p.invoiceId ?? null,
    sinValorar: lineasSinValorar(Array.isArray(p.lineas) ? (p.lineas as any[]) : []),
    ...datosDeAlbaranDelParte({ jobId: job.id, estado: p.estado, invoiceId: p.invoiceId }, conAlbaran.has(p.id)),
  }));

  // invoices[] y charge SÍ dependen de los presupuestos (tramos/cobro): un Job sin ninguno no
  // tiene → []/null.
  //
  // SCRUM-195 (rebanada 2) · SE PREGUNTA POR TODOS, no solo por `job.quoteId`. Antes las
  // facturas de un ADICIONAL no salían en el detalle: el pro no las veía, y no había error.
  // Y la condición de corte era `!job.quoteId`, que con 1:N es la pregunta equivocada — un
  // Trabajo manual (SCRUM-51) con un adicional colgado tiene `quoteId` null y SÍ tiene
  // facturas que enseñar.
  const quotesDelTrabajo = await quotesDeJob(job);
  // SCRUM-423 · el eje de ENTREGA viaja TAMBIÉN por esta salida temprana. Un Trabajo manual
  // (SCRUM-51) no tiene presupuesto contra el que medir, y eso es `sin_eje` — una respuesta, no un
  // fallo. Omitir el campo aquí dejaría a la pantalla sin poder distinguirlo de «no se pudo leer».
  // SCRUM-2015 · pero sin presupuesto PUEDE haber facturas (la del parte, la del trabajo): la salida
  // temprana es solo para el trabajo que no tiene NI presupuestos NI facturas.
  if (quotesDelTrabajo.length === 0 && base.invoices.length === 0) {
    return {
      // SCRUM-650 · `asignados` viaja TAMBIÉN por esta salida temprana. Un Trabajo manual sin
      // presupuesto es la AVERÍA —el caso más frecuente del primer cliente real, y el que más se
      // reparte entre varios—: dejarlo fuera de aquí habría hecho que el selector saliera vacío
      // justo donde más falta hace, sin ningún error.
      ...base, customer, invoices: [], charge: null, albaranes, partes, asignados,
      entregaPendiente: entregaParaVista(entregaDelTrabajo([], albaranesRaw)),
    };
  }

  const detalles = quotesDelTrabajo.length === 0 ? [] : await prisma.quote.findMany({
    where: { id: { in: quotesDelTrabajo.map((q) => q.id) }, merchantId: job.merchantId }, // regla 2
    select: {
      id: true,
      charge: { select: { id: true, status: true, method: true, amount: true, currency: true } },
      Invoice: {
        select: SELECT_FACTURA_DE_LA_FICHA,
        orderBy: { createdAt: 'asc' },
      },
    },
  });

  // El ORIGINAL manda para `charge` (es el cobro base y el campo es singular en la API);
  // enseñar el de cada adicional es timeline multi-documento, o sea rebanada 3.
  const porIdDetalle = new Map(detalles.map((d) => [d.id, d]));
  const quote = quotesDelTrabajo.length === 0 ? null : porIdDetalle.get(quotesDelTrabajo[0].id) ?? null;
  // Las FACTURAS sí se juntan todas y se ordenan por fecha: son el dinero, y omitir las del
  // adicional es exactamente lo que este cambio viene a cerrar.
  //
  // 🔴 SCRUM-2015 · LAS QUE NO VIENEN DE UN PRESUPUESTO no se buscan otra vez aquí: las decidió
  // `serializeJob` (`base.invoices`) con `facturasPorSuDocumento`, el mismo criterio que la lista. La
  // ficha solo trae la fila ENTERA de las que le faltan (las de parte o gasto: 1980, 1780c), por id y
  // del merchant, y las junta con las de sus presupuestos. Dos criterios para «las facturas del
  // trabajo» serían dos pantallas que un día dicen cosas distintas (SCRUM-816).
  const filaEntera = new Map<number, FacturaDeLaFicha>();
  for (const q of quotesDelTrabajo) for (const f of porIdDetalle.get(q.id)?.Invoice ?? []) filaEntera.set(f.id, f);
  const faltan = base.invoices.map((i) => i.id).filter((id) => !filaEntera.has(id));
  if (faltan.length) {
    const sueltas = await prisma.invoice.findMany({
      where: { id: { in: faltan }, merchantId: job.merchantId }, // regla 2
      select: SELECT_FACTURA_DE_LA_FICHA,
    });
    for (const f of sueltas) filaEntera.set(f.id, f);
  }
  const facturasDelTrabajo = juntarFacturas([...filaEntera.values()]);
  // SCRUM-2016c · el reparto ya lo decidió `serializeJob`; aquí solo se le pone a su fila.
  const parteDe = new Map(base.invoices.map((i) => [i.id, i.parteDelTrabajo]));

  // SCRUM-85: payToken (Charge.receiptToken) AÑADIDO para el link público /pay/invoice/:token
  // (IDOR/RGPD — ya no acepta el id numérico). chargeId se CONSERVA: lo sigue usando la
  // acción autenticada /admin/charges/:chargeId/confirm-bizum (no es superficie pública).
  // SCRUM-885 · ¿le llegó al cliente el documento de ESTE cobro? Los hechos ya guardados, para que
  // la fila de la factura pueda avisar si no salió ni por email ni por WhatsApp. Se relee en cada
  // detalle: un WhatsApp que Meta marca fallido DESPUÉS hace aparecer el aviso sin tocar nada.
  // Sólo lectura y dos consultas para todas las facturas: nada se envía desde aquí.
  const idsDeCobro = [...new Set(facturasDelTrabajo.map((inv) => inv.chargeId).filter((x): x is number => x != null))];
  // SCRUM-1808b · la MISMA consulta trae ahora el estado de cada cobro, no solo los pagados: la ficha
  // ofrece «Cancelar cobro» con el cobro `pending`. `pagados` se deriva de ella y no cambia.
  const [cobrosDelTrabajo, filasWhatsapp] = idsDeCobro.length === 0
    ? [[], []]
    : await Promise.all([
        prisma.charge.findMany({
          where: { id: { in: idsDeCobro }, merchantId: job.merchantId }, // regla 2
          select: { id: true, status: true },
        }),
        prisma.whatsAppMessage.findMany({
          where: { merchantId: job.merchantId, relatedType: 'charge', relatedId: { in: idsDeCobro } }, // regla 2
          select: { relatedId: true, status: true, createdAt: true },
        }),
      ]);
  const pagados = new Set(cobrosDelTrabajo.filter((c) => c.status === 'paid').map((c) => c.id));
  const estadoDeCobro = new Map<number, string>(cobrosDelTrabajo.map((c) => [c.id, c.status]));
  const envioDe = (chargeId: number | null) =>
    chargeId != null && pagados.has(chargeId)
      ? envioDelDocumento({
          clienteEmail: customer?.email,
          filasWhatsapp: filasWhatsapp.filter((w) => w.relatedId === chargeId),
        })
      : null;

  // SCRUM-2190f · las que ya no se deben porque una R1 se llevó su importe entero. Solo lectura, y solo se
  // pregunta si queda alguna sin cobrar: la regla no mira las cobradas.
  const rectificadas = facturasDelTrabajo.some((inv) => inv.status !== 'paid')
    ? await rectificadasDelTrabajo(job) : new Set<number>();

  const invoices = await Promise.all(facturasDelTrabajo.map(async (inv) => ({
    id: inv.id,
    number: inv.number,               // número visible de la factura/justificante
    total: Number(inv.total),         // Decimal(12,2) → Number (como serializeJob)
    // SCRUM-2016c · lo que de esa factura es de ESTE trabajo: el total, salvo en una recapitulativa. El
    // `total` sigue siendo el del documento: «Marcar pagada» cobra la factura entera.
    parteDelTrabajo: parteDe.get(inv.id) ?? Number(inv.total),
    currency: inv.currency,
    createdAt: inv.createdAt,
    pdfUrl: inv.pdfUrl,
    type: inv.type,                   // F1 | JUST | R1 (para el copy del timeline)
    status: inv.status,               // ← GAP CERRADO (semáforo por tramo)
    paidAt: inv.paidAt,               // ← GAP CERRADO
    chargeId: inv.chargeId,           // acción admin confirm-bizum (autenticada, NO es link público)
    payToken: inv.chargeId ? await ensureChargeReceiptToken(inv.chargeId, prisma) : null, // ← GAP CERRADO (link /pay/invoice/:token)
    stageLabel: inv.stageLabel,       // SCRUM-27: etiqueta del tramo (custom); null en presets
    rectifiesId: inv.rectifiesId,     // SCRUM-319 (G4): a qué factura rectifica (solo R1)
    envioDocumento: envioDe(inv.chargeId), // SCRUM-885: null si su cobro no está pagado
    // SCRUM-1804 (PARTE S de SCRUM-1316) · con línea al 10 %, marcar cobrada exige el medio (c.22438).
    // La misma regla y la misma lista que sirve GET /admin/invoices/:id: la ficha no las decide.
    conIvaAlDiez: llevaLineaAlDiez(inv.lines),
    metodosConAvisoIvaAlDiez: METODOS_CON_AVISO_IVA_10,
    // SCRUM-1808b · el estado del cobro de la factura, o `null` si no tiene: el mismo nombre y dato que
    // GET /admin/invoices/:id (`estadoDelCobroDeLaFactura`). La ficha solo ofrece cancelarlo con `pending`.
    estadoDelCobro: inv.chargeId != null ? (estadoDeCobro.get(inv.chargeId) ?? null) : null,
    // SCRUM-2190f · rectificada por el TOTAL y sin cobrar: su enlace ya no se paga. Una rectificación parcial da `false`.
    rectificadaPorElTotal: rectificadas.has(inv.id),
  })));

  const charge = quote?.charge
    ? {
        id: quote.charge.id,
        status: quote.charge.status,
        method: quote.charge.method,
        amount: Number(quote.charge.amount),
        currency: quote.charge.currency,
        operario: base.operario, // SCRUM-22: autoría del Trabajo propagada al cobro (regla 2, vía base)
      }
    : null;

  // SCRUM-423 · «qué queda por ENTREGAR», el eje que C6 construyó y que hasta hoy no salía de su
  // test. Sin consulta nueva: `quotesDelTrabajo` ya viene con `lines` (QUOTE_SELECT) y con el
  // ORIGINAL el primero, que es lo que `entregaDelTrabajo` necesita para decidir el eje y
  // `hayAdicionales`. Los albaranes van CRUDOS —`albaranesRaw`— y no los serializados: el cálculo
  // mira `lineas`, `estado` y `modoValoracion`, y el serializado no está obligado a conservarlos.
  // SCRUM-1369 · sólo lo ACEPTADO es un compromiso de entrega: un borrador no deja líneas «sin
  // entregar». El criterio es el de `dineroDelTrabajo.ts`, aplicado en `presupuestosQueSeEntregan`.
  const entrega = entregaParaVista(entregaDelTrabajo(presupuestosQueSeEntregan(quotesDelTrabajo), albaranesRaw));

  return { ...base, customer, invoices, charge, albaranes, partes, asignados, entregaPendiente: entrega };
}

/**
 * SCRUM-2197 · una ventana que contiene ENTERO el día de hoy en cualquier zona horaria: dos instantes del
 * mismo día natural nunca distan más de 25 h (el día del cambio de hora). Trae de más a propósito: qué es
 * «hoy» lo decide un solo sitio, `esParaHoy` (jobsView.js), con la zona del negocio.
 */
function alrededorDeHoy(ahora: Date): { gte: Date; lte: Date } {
  const margen = 25 * 3_600_000;
  return { gte: new Date(ahora.getTime() - margen), lte: new Date(ahora.getTime() + margen) };
}

// GET /admin/jobs — lista para la vista "Esta semana" (simple, por fecha)
router.get('/', async (req, res) => {
  try {
    // SCRUM-23 (S1 roles · S3 filtrar en BACKEND): el técnico solo ve los Trabajos que
    // originó (operarioId = él; autoría inmutable de SCRUM-22). Admin/owner: sin cambio.
    // El filtro va en la QUERY, jamás ocultando en front datos ya enviados.
    // SCRUM-147: se pregunta por CAPACIDAD, no por igualdad a 'tecnico'. Era una DENYLIST y por
    // tanto fail-OPEN: cualquier rol que no fuera exactamente 'tecnico' se saltaba el filtro y
    // veía TODOS los Trabajos del merchant. `seesOnlyOwnJobs` complementa un allowlist de
    // 'admin', así que un rol desconocido queda RESTRINGIDO — misma lección que SCRUM-55 dejó
    // escrita en consolidar-albaranes (:470) y que aquí no se había aplicado.
    // SCRUM-467 · LOS DOS EJES, y NO son el mismo campo — lo declara el schema de `Job`:
    // `operarioId` es AUTORÍA (quien creó el presupuesto, congelada al aceptar — SCRUM-52) y
    // `assignedUserId` es QUIEN LO EJECUTA (SCRUM-10). Filtrar solo por el primero dejaba fuera
    // los Trabajos que a alguien le ASIGNAN: **asignar un trabajo no hacía que el técnico lo
    // viera**, y había 6 con `assignedUserId` escrito que no miraba nadie.
    // No se unifican los campos —son dos ideas distintas—: se filtra por LOS DOS.
    const where: {
      merchantId: number;
      operarioId?: number | null;
      OR?: Array<{ operarioId?: number | null; assignedUserId?: number | null }>;
      archivedAt?: { not: null } | null;
    } = { merchantId: req.merchantId };
    // SCRUM-2127 · fuera los archivados; `?archivados=1` trae SOLO ésos. El recorte por rol va igual en los dos.
    where.archivedAt = filtroDeArchivados(req.query.archivados);
    const restringido = seesOnlyOwnJobs(req.userRole);
    // SCRUM-650 (T1) paso B · LOS TRES EJES. El tercero —la tabla puente— no es cosmetico: sin el,
    // un tecnico asignado por la tabla NUEVA no veria su trabajo, que es literalmente el defecto
    // que SCRUM-467 arreglo. Los ejes salen de UNA fuente (`ejesDeVisibilidad`) para que esta ruta
    // y la de albaranes no puedan quedarse con listas distintas.
    if (restringido) {
      where.OR = [
        { operarioId: req.teamMemberId },
        { assignedUserId: req.teamMemberId },
        // SCRUM-650 (T1) paso B · EL TERCER EJE. Los dos de arriba se quedan ESCRITOS TAL CUAL: el
        // guard de SCRUM-467 los comprueba por su texto, y sacarlos a una funcion comun lo ponia en
        // rojo sin que la garantia cambiara. Es de otro carril y no se toca (regla 9), asi que aqui
        // se AMPLIA. Lo que impide que las dos rutas se separen es el guard de SCRUM-650b, que
        // exige los TRES en las dos.
        { assignees: { some: { teamMemberId: req.teamMemberId } } },
      ] as typeof where.OR;
    }

    // SCRUM-148: ?operarioId=<id> | 'owner' → Trabajos de ESE operario, para el detalle por
    // miembro del hub de Equipo.
    //
    // ⚠️ EL FILTRO VA ENCIMA DEL ROW-LEVEL, NUNCA EN SU LUGAR. Para quien está restringido
    // (SCRUM-23/147) el `where.operarioId` ya está fijado a SÍ MISMO y el parámetro se
    // IGNORA por completo: si se asignara aquí, un técnico tendría, con un query param, la
    // llave para leer los Trabajos de un compañero — justo el agujero que SCRUM-23 cerró.
    // Ignorar en vez de responder 403 es deliberado: el hub que usa este parámetro es
    // admin-only, así que un restringido que lo mande no tiene caso de uso legítimo, y
    // devolverle SUS trabajos es una respuesta correcta y sin oráculo (no le dice si el
    // operario que preguntaba existe).
    if (!restringido) {
      const raw = req.query.operarioId;
      // 'owner' explícito: el propietario no tiene fila en team_members y sus Trabajos van con
      // operarioId null. Un parámetro vacío o un 0 accidental NO pueden significar "los del
      // propietario" por descuido; lo que no se entiende, no filtra.
      if (raw === 'owner') where.operarioId = null;
      else if (raw !== undefined && cabeEnColumnaInt(Number(raw))) where.operarioId = Number(raw);
    }
    const jobs = await prisma.job.findMany({
      where,
      orderBy: [{ scheduledAt: 'asc' }, { id: 'desc' }],
      take: 200,
    });
    // SCRUM-2197 · la lista viene del más antiguo al más nuevo: llena, los de HOY se quedaban fuera y
    // «Para hoy» decía de menos. Con el MISMO `where` (negocio y rol) se añaden los de alrededor de ahora.
    // Van detrás: el tope se llenó con fechas anteriores, así que el orden no cambia. Si la última fila no
    // tiene fecha (van al final) o es de más adelante, los de hoy ya están y no se vuelve a preguntar.
    const ventana = alrededorDeHoy(new Date());
    const ultima = jobs.length >= 200 ? jobs[jobs.length - 1].scheduledAt : null;
    if (ultima && ultima <= ventana.lte) {
      const yaEstan = new Set(jobs.map((j) => j.id));
      const deHoy = await prisma.job.findMany({
        where: { ...where, merchantId: req.merchantId, scheduledAt: ventana },
        orderBy: [{ scheduledAt: 'asc' }, { id: 'desc' }],
      });
      jobs.push(...deHoy.filter((j) => !yaEstan.has(j.id)));
    }
    // SCRUM-58: un solo lote para toda la lista → 3 consultas fijas en vez de 3 por fila.
    const refs = await loadJobRefs(jobs);
    const out = [];
    for (const j of jobs) out.push(await serializeJob(j, refs));
    // SCRUM-1662 (c.21555) · las notas internas son solo del jefe: ver `trabajoParaElRol`.
    return res.json(out.map((s) => trabajoParaElRol(s, req.userRole)));
  } catch (err: any) {
    console.error('[GET /admin/jobs]', err?.message || err);
    return res.status(500).json({ error: 'internal_error' });
  }
});

// GET /admin/jobs/:id — DETALLE del Trabajo (SCRUM-12, solo lectura, aditivo).
// Tenancy idéntica al resto de handlers :id (findFirst { id, merchantId } → 404).
// ── SCRUM-651 (T2) · ABRIR UN TRABAJO SIN PRESUPUESTO ───────────────────────────────────
//
// LA PUERTA QUE FALTABA. Hasta hoy el ÚNICO creador de Trabajos era `ensureJobForQuote`, que
// arranca en `quote → accepted`: no había forma de meter una AVERÍA en el producto, que es el
// caso MÁS frecuente del primer cliente real. Nadie presupuesta una urgencia.
//
// ⚠️ La exigencia era DE HECHO, no del esquema: `Job.quoteId` ya era `Int?`. Cero cambios de
// schema, que es el freno duro del proyecto.
//
// 🔴 NO ES ADMIN-ONLY, y está medido: quien coge la avería es el técnico, en la calle. El gate
// por CAMPO del PATCH sigue intacto (`tipoOperacion`, `assignedUserId`, cerrar) — aquí no se
// escribe ninguno de esos, así que abrir la creación no abre nada de dinero ni de reparto.
router.post('/', async (req, res) => {
  try {
    const entrada = datosDeTrabajoDirecto(req.body);
    if (!entrada.ok) return res.status(400).json({ error: entrada.error });

    // regla 2 · el cliente tiene que ser DE ESTE merchant. Y se comprueba ANTES de crear: sin
    // esto, un `customerId` de otro merchant fabricaría un Trabajo que apunta fuera del inquilino
    // y que nadie podría ni ver ni borrar.
    const customer = await prisma.customer.findFirst({
      where: { id: entrada.datos.customerId, merchantId: req.merchantId },
      select: { id: true },
    });
    if (!customer) return res.status(404).json({ error: 'customer_not_found' });

    const job = await prisma.job.create({
      data: filaDeTrabajoDirecto(req.merchantId, entrada.datos, req.teamMemberId ?? null),
    });

    // SCRUM-651 · traza del Trabajo abierto SIN presupuesto (acción aprobada el 2-sep-2026). El
    // camino del presupuesto ya dejaba la suya; éste no dejaba ninguna, y un registro con un
    // agujero es peor que no tenerlo. Fire-and-forget, como el resto de `recordAudit`.
    recordAudit({
      merchantId: req.merchantId,
      teamMemberId: req.teamMemberId ?? null,
      action: 'trabajo_creado',
      entityType: 'job',
      entityId: job.id,
    });
    return res.status(201).json(trabajoParaElRol(await serializeJob(job), req.userRole)); // SCRUM-1662
  } catch (err: any) {
    console.error('[jobs] POST / falló:', err?.message || err);
    return res.status(500).json({ error: 'server_error' });
  }
});

// SCRUM-1706 (PILOTO-1) · ¿SE LO ASIGNARON? La segunda mitad de la pertenencia en `/:id`.
// La LISTA filtra por los tres ejes (autoría, `assignedUserId` y la tabla `assignees`; SCRUM-467 +
// SCRUM-650) y las puertas de `/:id` miraban solo la autoría: el operario veía en la lista el trabajo
// que le asignaban y al abrirlo recibía 404 («No pudimos cargar el trabajo»). Se pregunta DENTRO del
// `if` de autoría —solo cuando no es el autor— con `esSuyoElTrabajo` (los tres ejes, UNA fuente), así
// la lectura y la escritura de este recurso siguen mirando lo mismo que la lista.
// La decisión se toma AQUÍ, en código, sobre los dueños leídos — no se delega en un `where`: un
// `where` mal formado (o un doble que no lo interpreta, SCRUM-1390b) devolvería la fila y abriría.
async function asignadoAlTecnico(merchantId: number, jobId: number, teamMemberId: number | null | undefined): Promise<boolean> {
  const duenos = await prisma.job.findFirst({ where: { id: jobId, merchantId }, select: SELECT_DUENOS });
  return esSuyoElTrabajo(duenos, teamMemberId);
}

/**
 * GET /admin/jobs/companeros — la lista ESTRECHA para la hoja «¿A quién se lo pasas?». `GET /admin/team` es solo
 * del dueño y trae correos y roles: aquí van id y nombre de los compañeros ACTIVOS, sin quien pregunta. No
 * depende de un trabajo: la pantalla la pide UNA vez y con ella decide si ofrece «Pasar a otro técnico» (sin
 * nadie a quien pasarlo, la opción no se pinta: SCRUM-2008 c.23685). Va ANTES de `/:id`, que si no la tomaría
 * por un id.
 */
router.get('/companeros', async (req, res) => {
  try {
    return res.json({ companeros: await companerosDe(req.merchantId!, req.teamMemberId ?? null) });
  } catch (err: any) {
    console.error('[GET /admin/jobs/companeros]', err?.message || err);
    return res.status(500).json({ error: 'internal_error' });
  }
});
router.get('/:id', async (req, res) => {
  try {
    const id = Number(req.params.id);
    if (!cabeEnColumnaInt(id)) return res.status(400).json({ error: 'invalid_id' });
    const job = await prisma.job.findFirst({ where: { id, merchantId: req.merchantId } });
    if (!job) return res.status(404).json({ error: 'not_found' });
    // SCRUM-23: row-level por operario dentro del MISMO merchant. Un técnico no abre por
    // URL el Trabajo de otro → 404 (mismo patrón que la tenancy: no filtra existencia).
    // SCRUM-147: por capacidad (ver el comentario de GET /admin/jobs y roleCapabilities.ts).
    if (seesOnlyOwnJobs(req.userRole) && job.operarioId !== req.teamMemberId) {
      if (!(await asignadoAlTecnico(req.merchantId!, job.id, req.teamMemberId))) { // SCRUM-1706
        return res.status(404).json({ error: 'not_found' });
      }
    }
    const instalacion = await instalacionDelTrabajo(job); // SCRUM-2198af
    return res.json({ ...trabajoParaElRol(await serializeJobDetail(job), req.userRole), ...(instalacion && { instalacion }) }); // SCRUM-1662 (c.21555)
  } catch (err: any) {
    console.error('[GET /admin/jobs/:id]', err?.message || err);
    return res.status(500).json({ error: 'internal_error' });
  }
});

/**
 * GET /admin/jobs/:id/gastos — SCRUM-370: LOS GASTOS DE ESTE TRABAJO.
 *
 * ─────────────────────────────────────────────────────────────────────────────────────────
 * EL DEFECTO: QUIEN PUEDE CREAR ALGO NO PODÍA VOLVER A VERLO
 *
 * «+ Añadir gasto» se construyó **para el técnico** (SCRUM-135: compra material en la furgoneta y
 * lo registra sin llamar al jefe). Pero `GET /admin/expenses` es `requireRole('admin')` y su nav
 * está oculto, así que tras el toast de confirmación **el gasto desaparecía para él para
 * siempre**. No es que no se guardara —se guarda, con su `quoteId`—: es que su autor no podía
 * comprobarlo.
 *
 * ─────────────────────────────────────────────────────────────────────────────────────────
 * POR QUÉ UNA RUTA POR TRABAJO Y NO ABRIR `GET /admin/expenses` AL TÉCNICO
 *
 * Abrir el listado global con `?quoteId=` habría dejado enumerar cotizaciones y ver los gastos de
 * CUALQUIER trabajo del merchant, incluidos los que no son suyos. Esta ruta cuelga del Trabajo, así
 * que hereda el mismo candado que `GET /admin/jobs/:id`: tenencia por `merchantId` **y** la regla
 * de SCRUM-147 —un técnico solo ve SUS Trabajos—. Se abre lo justo, y por el sitio que ya decide
 * quién puede mirar.
 *
 * ⚠️ ALCANCE DECLARADO, y el límite es del ticket vecino: **sin totales, sin márgenes y sin
 * comparar con el presupuesto**. Eso es rentabilidad por obra y tiene su propio camino
 * (`GET /admin/expenses/margin/:quoteId`, admin-only), que aquí NO se toca. Esto solo devuelve lo
 * que el usuario metió, para que pueda verlo.
 */
router.get('/:id/gastos', async (req, res) => {
  try {
    const id = Number(req.params.id);
    if (!cabeEnColumnaInt(id)) return res.status(400).json({ error: 'invalid_id' });
    const job = await prisma.job.findFirst({ where: { id, merchantId: req.merchantId } });
    if (!job) return res.status(404).json({ error: 'not_found' });
    if (seesOnlyOwnJobs(req.userRole) && job.operarioId !== req.teamMemberId) {
      if (!(await asignadoAlTecnico(req.merchantId!, job.id, req.teamMemberId))) { // SCRUM-1706
        return res.status(404).json({ error: 'not_found' });
      }
    }
    // SCRUM-1898 · el gasto es del TRABAJO: salen los que llevan su `jobId` Y los históricos
    // (`job_id` NULL) por cualquiera de sus presupuestos (el original, `Job.quoteId`, y los
    // adicionales, `Quote.jobId`). Una avería sin presupuesto ya no da `[]` por fuerza.
    const quoteIds = await quoteIdsDelTrabajo(req.merchantId!, job); // SCRUM-1994b: un sitio con la cuenta del parte
    const gastos = await listExpenses(req.merchantId!, { delTrabajo: { jobId: job.id, quoteIds } });
    // SCRUM-1898b · `valoradoEn` sólo al admin (veta de dinero, como `trabajoParaElRol`).
    if (seesOnlyOwnJobs(req.userRole)) return res.json({ gastos });
    const valorados = await dondeEstanValorados(req.merchantId!, gastos.map((g) => g.id));
    return res.json({ gastos: gastos.map((g) => ({ ...g, valoradoEn: valorados.get(g.id) ?? null })) });
  } catch (err: any) {
    console.error('[GET /admin/jobs/:id/gastos]', err?.message || err);
    return res.status(500).json({ error: 'internal_error' });
  }
});

/**
 * GET /admin/jobs/:id/facturable — SCRUM-1980 Fase 1: QUÉ PARTES Y GASTOS DE ESTE TRABAJO pueden ir a
 * un documento («Presupuesto del trabajo»). La regla vive en `facturableDelTrabajo.ts` (§3 del diseño);
 * aquí solo la puerta: solo admin (precios, lo facturado y el coste de los gastos son dinero, la veta de
 * `valoradoEn`), tenencia por `merchantId` y 404 al trabajo ajeno. Solo lectura: nada se marca.
 */
router.get('/:id/facturable', requireRole('admin'), async (req, res) => {
  try {
    const id = Number(req.params.id);
    if (!cabeEnColumnaInt(id)) return res.status(400).json({ error: 'invalid_id' });
    const job = await prisma.job.findFirst({
      where: { id, merchantId: req.merchantId },
      select: { id: true, quoteId: true, customerId: true },
    });
    if (!job) return res.status(404).json({ error: 'not_found' });
    // SCRUM-2086 · el aviso suma ENTERA una recapitulativa de varios trabajos: aquí se le quita lo que es de
    // los otros. En la ruta y no en `facturableDelTrabajo()`: a esa la llama el emisor antes de emitir (regla 40).
    // Solo de las que ella ha contado: ni anuladas ni rectificativas.
    // SCRUM-2134 · y la rectificativa de una factura de albarán, que ella no ve (no lleva presupuesto ni marca),
    // entra aquí con la parte de este trabajo: su total ya es negativo. Solo si su original está contada.
    // SCRUM-2162 · y la de una factura de un PARTE o de un GASTO, entera: esas facturas son de un solo trabajo.
    const quoteIds = await quoteIdsDelTrabajo(req.merchantId!, job);
    const [facturable, deAlbaran, porDocumento] = await Promise.all([
      facturableDelTrabajo(req.merchantId!, job),
      facturasDeAlbaran(prisma, [{ id: job.id, merchantId: req.merchantId! }]),
      facturasPorSuDocumento(prisma, [{ id: job.id, merchantId: req.merchantId!, quoteIds }]),
    ]);
    const suyas = deAlbaran.get(job.id) ?? [];
    const vivas = suyas.filter((f) => f.status !== 'annulled');
    const contadas = new Set(vivas.filter((f) => f.rectifiesId == null).map((f) => f.id));
    const ajuste = vivas.reduce((s, f) => {
      if (f.rectifiesId == null) return s.plus(f.parteDelTrabajo).minus(f.total);
      return contadas.has(f.rectifiesId) ? s.plus(f.parteDelTrabajo) : s;
    }, new Prisma.Decimal(0));
    // Una vez cada una: fuera la que ya entró por su albarán, y la de un presupuesto del trabajo, que ya está sumada.
    const deDocumento = (porDocumento.get(job.id) ?? []).filter((f) => f.status !== 'annulled');
    const contadasPorDocumento = new Set(deDocumento.filter((f) => f.rectifiesId == null).map((f) => f.id));
    const porAlbaran = new Set(suyas.map((f) => f.id));
    const rectificativasDeDocumento = deDocumento.filter((f) => f.rectifiesId != null
      && contadasPorDocumento.has(f.rectifiesId)
      && !porAlbaran.has(f.id)
      && !(f.quoteId != null && quoteIds.includes(f.quoteId)));
    const restaDeDocumento = rectificativasDeDocumento.reduce((s, f) => s.plus(f.total), new Prisma.Decimal(0));
    const ya = facturable.yaFacturadoDelTrabajo;
    // SCRUM-1233u · la factura que ya lleva ese parte, ¿está anulada? (La de un presupuesto ya no lo cierra: SCRUM-2195.)
    // Solo lo DICE: qué se puede elegir no cambia. Aquí y no en `facturableDelTrabajo()`, por lo mismo que el aviso de arriba (regla 40).
    const idsDeFactura = [...new Set(facturable.partes.flatMap((x) => (x.documento?.tipo === 'factura' ? [x.documento.id] : [])))];
    const anuladas = new Set(idsDeFactura.length
      ? (await prisma.invoice.findMany({
          where: { id: { in: idsDeFactura }, merchantId: req.merchantId, status: 'annulled' }, // regla 2
          select: { id: true },
        })).map((x) => x.id)
      : []);
    const conAnulada = <T extends { documento?: DocumentoQueLaTiene }>(x: T) => (x.documento?.tipo === 'factura' && anuladas.has(x.documento.id)
      ? { ...x, documento: { ...x.documento, anulada: true } } : x);
    return res.json({
      ...facturable,
      partes: facturable.partes.map(conAnulada),
      yaFacturadoDelTrabajo: { ...ya, importe: new Prisma.Decimal(ya.importe).plus(ajuste).plus(restaDeDocumento).toNumber() },
    });
  } catch (err: any) {
    console.error('[GET /admin/jobs/:id/facturable]', err?.message || err);
    return res.status(500).json({ error: 'internal_error' });
  }
});

/**
 * POST /admin/jobs/:id/facturar — SCRUM-1980 Fase 2: LA FACTURA DEL TRABAJO con los partes y gastos
 * elegidos (`{ parteIds, gastos: [{ id, precio, tipoIva }] }`). Emite por el flujo de siempre
 * (`emitInvoice`, origen `C7-trabajo`) y marca lo facturado en la MISMA transacción: el dominio entero vive
 * en `invoicing/domain/facturaDelTrabajo.ts`. Solo admin (dinero), como `POST /admin/partes/:id/facturar`.
 */
router.post('/:id/facturar', requireRole('admin'), facturarTrabajo);

/**
 * GET /admin/jobs/:id/fotos — SCRUM-1938: EL HISTÓRICO DE FOTOS DEL TRABAJO, agrupado por parte.
 *
 * Las fotos cuelgan del PARTE (`attachments`, `entityType: 'parte'`, `partes.routes.ts`); aquí solo se
 * juntan las de los partes de este trabajo. El candado es el de `GET /admin/jobs/:id/gastos` y el de la
 * propia ficha: tenencia por `merchantId` y, para el técnico, SUS trabajos (los tres ejes). El que ve el
 * trabajo ve sus partes en la ficha, así que ve sus fotos. Sin importes: no hay ninguno que mandar.
 *
 * Dos consultas, como la lista de partes del detalle (`jobId` es columna suelta, sin relación), y las dos
 * con `merchantId`: un parte de otra cuenta con el mismo número de trabajo no se cuela (regla 2).
 * Grupos: partes más recientes primero; dentro, cronológico (`agruparFotosPorParte`).
 */
// SCRUM-1974 · la puerta de las TRES rutas de fotos del trabajo (leer, subir, quitar): tenencia por
// `merchantId` y, para el técnico, SUS trabajos — el candado que ya tenía el GET de SCRUM-1938, sacado
// aquí para que las tres digan lo mismo (tres copias de un candado divergen, y la que se queda atrás da
// ACCESO). 404 y no 403: el código no dice si el trabajo existe.
async function findTrabajo(req: any): Promise<{ ok: true; job: { id: number; quoteId: number | null } } | { ok: false; status: number }> {
  const id = Number(req.params.id);
  if (!cabeEnColumnaInt(id)) return { ok: false, status: 400 };
  // SCRUM-860: solo lo que pide el candado; el trabajo no viaja en la respuesta.
  const job = await prisma.job.findFirst({ where: { id, merchantId: req.merchantId }, select: { id: true, operarioId: true, quoteId: true } });
  if (!job) return { ok: false, status: 404 };
  if (seesOnlyOwnJobs(req.userRole) && job.operarioId !== req.teamMemberId) {
    if (!(await asignadoAlTecnico(req.merchantId!, job.id, req.teamMemberId))) return { ok: false, status: 404 };
  }
  return { ok: true, job: { id: job.id, quoteId: job.quoteId } };
}

/** Lo que viaja de cada foto del TRABAJO: lo mismo que de las del parte, sin bytes ni sha. */
const SELECT_FOTO_DEL_TRABAJO = { id: true, url: true, mime: true, texto: true, createdAt: true } as const;

function fotosDelTrabajo(merchantId: number, jobId: number) {
  return prisma.attachment.findMany({
    where: { merchantId, entityType: 'job', entityId: jobId },
    orderBy: [{ createdAt: 'asc' }, { id: 'asc' }],
    select: SELECT_FOTO_DEL_TRABAJO,
  });
}

router.get('/:id/fotos', async (req, res) => {
  try {
    const found = await findTrabajo(req);
    if (!found.ok) return res.status(found.status).json({ error: found.status === 400 ? 'invalid_id' : 'not_found' });
    const { job } = found;
    const partes = (await prisma.parteTrabajo.findMany({
      where: { merchantId: req.merchantId, jobId: job.id },
      orderBy: [{ fecha: 'desc' }, { id: 'desc' }],
      select: { id: true, numero: true, fecha: true, estado: true },
    })).map((p) => ({ id: p.id, numero: p.numero, fecha: p.fecha, editable: puedeEditarContenido(p.estado as EstadoParte).ok }));
    // SCRUM-1974: las que cuelgan del TRABAJO (subidas sin parte en borrador) y a dónde iría la siguiente.
    const delTrabajo = await fotosDelTrabajo(req.merchantId!, job.id);
    const destino = destinoDeLaFoto(partes);
    if (!partes.length) return res.json({ grupos: [], delTrabajo, destino });
    const fotos = await prisma.attachment.findMany({
      where: { merchantId: req.merchantId, entityType: 'parte', entityId: { in: partes.map((p) => p.id) } },
      orderBy: [{ createdAt: 'asc' }, { id: 'asc' }],
      select: { id: true, entityId: true, url: true, mime: true, texto: true, createdAt: true },
    });
    return res.json({ grupos: agruparFotosPorParte(partes, fotos), delTrabajo, destino });
  } catch (err: any) {
    console.error('[GET /admin/jobs/:id/fotos]', err?.message || err);
    return res.status(500).json({ error: 'internal_error' });
  }
});

/**
 * POST /admin/jobs/:id/fotos — SCRUM-1974: sube una foto AL TRABAJO (`entityType: 'job'`).
 *
 * La pantalla solo la usa cuando el trabajo no tiene parte en borrador (`destino.tipo === 'trabajo'`); con
 * borrador, la foto va a `POST /admin/partes/:id/fotos`. Calco de esa ruta: mismas reglas del cuerpo
 * (`fotoDelCuerpo`), misma idempotencia por bytes (`fotoYaSubida`, una repetida no consume plaza) y el
 * mismo servido (`GET /admin/attachments/:id`). Un trabajo no se firma: no hay candado de contenido.
 */
router.post('/:id/fotos', async (req, res) => {
  try {
    const found = await findTrabajo(req);
    if (!found.ok) return res.status(found.status).json({ error: found.status === 400 ? 'invalid_id' : 'not_found' });
    const { job } = found;
    // Los tres campos, nombrados AQUÍ: lo que la ruta lee del cuerpo se ve en la ruta (sonda de SCRUM-1185).
    const foto = fotoDelCuerpo({ mime: req.body?.mime, data: req.body?.data, texto: req.body?.texto });
    if (!foto.ok) {
      return res.status(foto.status).json(foto.message ? { error: foto.error, message: foto.message } : { error: foto.error });
    }
    const yaEstan = await prisma.attachment.findMany({
      where: { merchantId: req.merchantId, entityType: 'job', entityId: job.id },
      select: { id: true, data: true },
    });
    const duplicada = fotoYaSubida(foto.buffer, yaEstan);
    if (duplicada !== null) {
      return res.json({ ok: true, already: true, attachmentId: duplicada, url: `/admin/attachments/${duplicada}` });
    }
    if (yaEstan.length >= FOTOS_MAX_POR_TRABAJO) {
      return res.status(409).json({ error: 'max_fotos', message: MENSAJES_FOTOS_DEL_TRABAJO.tope });
    }
    // SCRUM-2013 · alta y url en UNA transacción, con el cerrojo del trabajo delante: contra un
    // DELETE /admin/jobs/:id simultáneo, o la foto nace antes (y se va con el trabajo, T4 «con sus fotos»), o
    // el trabajo ya no está y no se contesta un 201 por una foto que no existe (404 de abajo).
    const att = await prisma.$transaction(async (tx) => {
      await bloquearTrabajoParaHijo(tx, job.id, req.merchantId!);
      const creada = await tx.attachment.create({
        data: {
          merchantId: req.merchantId!,
          entityType: 'job',
          entityId: job.id,
          kind: 'photo',
          url: '',
          data: new Uint8Array(foto.buffer),
          mime: foto.mime,
          sizeBytes: foto.buffer.length,
          texto: foto.texto,
        },
        select: { id: true },
      });
      await tx.attachment.update({ where: { id: creada.id }, data: { url: `/admin/attachments/${creada.id}` } });
      return creada;
    });
    return res.status(201).json({ ok: true, attachmentId: att.id, url: `/admin/attachments/${att.id}` });
  } catch (err: any) {
    // SCRUM-2013 · el trabajo se borró mientras esperábamos su cerrojo: el mismo «no existe» de `findTrabajo`.
    if (err instanceof TrabajoDesaparecidoError) return res.status(404).json({ error: 'not_found' });
    console.error('[POST /admin/jobs/:id/fotos]', err?.message || err);
    return res.status(500).json({ error: 'internal_error' });
  }
});

/**
 * DELETE /admin/jobs/:id/fotos/:fotoId — SCRUM-1974: quita una foto que cuelga del TRABAJO.
 *
 * Solo las del trabajo (`entityType: 'job'`): la foto de un PARTE se quita por su ruta
 * (`DELETE /admin/partes/:id/fotos/:fotoId`), que es la que sabe que un parte firmado está congelado
 * (409). Aquí un id de parte, de otro trabajo o de otro merchant borra 0 filas = 404. Devuelve las que
 * quedan, para repintar.
 */
router.delete('/:id/fotos/:fotoId', async (req, res) => {
  try {
    const found = await findTrabajo(req);
    if (!found.ok) return res.status(found.status).json({ error: found.status === 400 ? 'invalid_id' : 'not_found' });
    const { job } = found;
    const fotoId = Number(req.params.fotoId);
    if (!cabeEnColumnaInt(fotoId)) return res.status(400).json({ error: 'invalid_id' });
    const r = await prisma.attachment.deleteMany({
      where: { id: fotoId, merchantId: req.merchantId, entityType: 'job', entityId: job.id },
    });
    if (r.count === 0) return res.status(404).json({ error: 'not_found' });
    return res.json(await fotosDelTrabajo(req.merchantId!, job.id));
  } catch (err: any) {
    console.error('[DELETE /admin/jobs/:id/fotos/:fotoId]', err?.message || err);
    return res.status(500).json({ error: 'internal_error' });
  }
});

/**
 * GET /admin/jobs/:id/historial — SCRUM-2046: QUIÉN LO ASIGNÓ, LO CAMBIÓ DE ESTADO O DE CITA, y cuándo; más
 * los gastos y las horas, que ya llevaban autor. Del más nuevo al más viejo (`historialDelTrabajo`).
 *
 * En esta versión lo ve SOLO el jefe (SCRUM-1656 c.23479): `requireRole` da el 403 al técnico. Detrás va la
 * misma puerta que `GET /admin/jobs/:id` (`findTrabajo`), que es la que quedaría si un día se abre.
 */
router.get('/:id/historial', requireRole('admin'), async (req, res) => {
  try {
    const found = await findTrabajo(req);
    if (!found.ok) return res.status(found.status).json({ error: found.status === 400 ? 'invalid_id' : 'not_found' });
    return res.json({ movimientos: await historialDelTrabajo(req.merchantId!, found.job) });
  } catch (err: any) {
    console.error('[GET /admin/jobs/:id/historial]', err?.message || err);
    return res.status(500).json({ error: 'internal_error' });
  }
});

// ── SCRUM-2008 · EL TÉCNICO ASIGNADO PASA EL TRABAJO A UN COMPAÑERO ───────────────────────────────
//
// Ruta ESTRECHA y propia: el asignado se cambia A SÍ MISMO por un compañero, y nada más. No se le abre el
// PATCH (SCRUM-2012 cerró `assignedUserIds` a todo el que no es admin, y así sigue). El jefe reasigna como
// siempre, por el PATCH. Quién, con qué trabajos y por qué cada «no»: `domain/pasarTrabajo.ts`.
//
// ⚠️ DECLARADO, no escondido (c.23351): si quien lo pasa es el AUTOR (`operarioId`), lo sigue viendo,
// porque «es suyo» tiene tres ejes (`asignacionDeTrabajo.ts`) y pasarlo solo toca el de los asignados.

/** Los compañeros a quien se le puede pasar: ACTIVOS, de este negocio, sin él. Solo id y nombre. */
async function companerosDe(merchantId: number, yo: number | null): Promise<Array<{ id: number; nombre: string }>> {
  const filas = await prisma.teamMember.findMany({
    where: { merchantId, status: 'active', ...(yo !== null ? { id: { not: yo } } : {}) },
    select: { id: true, name: true },
    orderBy: { name: 'asc' },
  });
  return filas.map((f) => ({ id: f.id, nombre: f.name }));
}

/**
 * POST /admin/jobs/:id/pasar — `{ a }`. El asignado deja el trabajo y entra `a`, en UNA transacción (la
 * columna y la tabla puente, como el PATCH). Rastro: `trabajo_pasado` con `meta { de, a }`, que el jefe ve en
 * el Historial de la ficha (T8). Ningún envío: el compañero lo ve en su lista y en su Inicio porque ya es suyo.
 */
router.post('/:id/pasar', async (req, res) => {
  try {
    const id = Number(req.params.id);
    if (!cabeEnColumnaInt(id)) return res.status(400).json({ error: 'invalid_id' });
    const merchantId = req.merchantId!;
    const job = await prisma.job.findFirst({ where: { id, merchantId }, select: { id: true, status: true, operarioId: true, assignedUserId: true } });
    if (!job) return res.status(404).json({ error: 'not_found' });
    const yo = req.teamMemberId ?? null;
    // La misma puerta que `GET /:id`: a quien no lo ve, el trabajo no existe (404, no 403).
    if (seesOnlyOwnJobs(req.userRole) && job.operarioId !== yo) {
      if (!(await asignadoAlTecnico(merchantId, job.id, yo))) return res.status(404).json({ error: 'not_found' });
    }
    const a = leerCompanero(req.body?.a);
    const [merchant, companero, partes] = await Promise.all([
      prisma.merchant.findUnique({ where: { id: merchantId }, select: { tecnicosPuedenPasarTrabajos: true } }),
      a === null ? null : prisma.teamMember.findFirst({ where: { id: a, merchantId, status: 'active' }, select: { id: true } }),
      prisma.parteTrabajo.findMany({ where: { merchantId, jobId: job.id }, select: { id: true } }),
    ]);
    // SU fichaje: un tramo corriendo que creó ÉL en un parte de ESTE trabajo. El de otro no le para.
    const fichajeMio = yo === null || !partes.length ? null : await prisma.parteTramo.findFirst({
      where: { merchantId, parteId: { in: partes.map((p) => p.id) }, creadoPor: yo, fin: null, inicio: { not: null } },
      select: { id: true },
    });

    let decision: DecisionDePaso | null = null;
    let antes: number[] = [];
    await prisma.$transaction(async (tx) => {
      // Los asignados se leen DENTRO: dos pases a la vez no pueden partir del mismo «antes».
      antes = await leerAsignados(tx as unknown as ClienteDeAsignacion, job.id, job.assignedUserId);
      decision = decidirPaso({
        interruptor: merchant?.tecnicosPuedenPasarTrabajos !== false,
        estado: job.status,
        asignados: antes,
        yo,
        a,
        aEsCompanero: !!companero,
        fichajeMioEnMarcha: !!fichajeMio,
      });
      if (!decision.ok) return;
      await tx.job.update({ where: { id: job.id }, data: { assignedUserId: principalDe(decision.despues) } });
      await escribirAsignados(tx as unknown as ClienteDeAsignacion, job.id, decision.despues);
    });
    const d = decision as DecisionDePaso | null;
    if (!d) return res.status(500).json({ error: 'internal_error' });
    if (!d.ok) return res.status(d.status).json({ error: d.error });
    recordAudit({
      merchantId, teamMemberId: yo, action: 'trabajo_pasado', entityType: 'job', entityId: job.id,
      meta: { de: yo, a },
    });
    return res.json({ pasado: true, de: yo, a, asignados: d.despues, sigueViendolo: job.operarioId === yo });
  } catch (err: any) {
    console.error('[POST /admin/jobs/:id/pasar]', err?.message || err);
    return res.status(500).json({ error: 'internal_error' });
  }
});

// PATCH /admin/jobs/:id — { status?, scheduledAt?, notes?, queHayQueHacer?, assignedUserId? }
router.patch('/:id', async (req, res) => {
  try {
    const id = Number(req.params.id);
    if (!cabeEnColumnaInt(id)) return res.status(400).json({ error: 'invalid_id' });
    const job = await prisma.job.findFirst({ where: { id, merchantId: req.merchantId } });
    if (!job) return res.status(404).json({ error: 'not_found' });
    // 🔴 SCRUM-849 · LA MISMA COMPROBACION QUE `GET /:id`, QUE AQUI NO ESTABA.
    // Sin esto, un tecnico no podia ABRIR el Trabajo de otro (404 desde SCRUM-23) y si podia
    // ESCRIBIR en el. Los MISMOS ejes que la lectura de ESTE recurso (`GET /:id`), nunca mas: desde
    // SCRUM-1706 la lectura mira los tres (autor dentro del `if`, asignado en `asignadoAlTecnico`).
    if (seesOnlyOwnJobs(req.userRole) && job.operarioId !== req.teamMemberId) {
      if (!(await asignadoAlTecnico(req.merchantId!, job.id, req.teamMemberId))) { // SCRUM-1706
        return res.status(404).json({ error: 'not_found' });
      }
    }

    // SCRUM-120: gate por CAMPO (no por ruta — status/scheduledAt del día a día son del operario; las
    // `notes` dejaron de serlo con la firma de SCRUM-1662 c.21555: son solo del jefe).
    // Admin-only por afectar a FACTURACIÓN/DINERO: `tipoOperacion` (bandera fiscal: recapitulativa mensual
    // vs. al concluir), `assignedUserId` (reparto del equipo, S1) y cerrar el Trabajo (`status:'cerrado'`:
    // única transición IRREVERSIBLE de la FSM y mata la vía de "Cobrar el resto"). FAIL-CLOSED: si un técnico
    // manda CUALQUIERA (aunque venga mezclado con campos legítimos), se rechaza ENTERO — nada de aplicar
    // parcial en zona fiscal. (La UI ya deshabilita estos controles para el técnico; esto es el candado real.)
    // SCRUM-164: la REGLA vive en roleCapabilities.ts, junto al resto de reglas de rol, y aquí
    // solo se aplica. Antes era un `if` suelto con la lista de campos escrita a mano dentro del
    // handler: el único gate de rol de todo src/ invisible para la derivación de
    // scrum55-admin-fail-closed (que reconoce el marcador que pone requireRole, y un `if` no lo
    // lleva). Sigue siendo gate por CAMPO —convertirlo en requireRole('admin') dejaría al
    // técnico sin tocar sus propios trabajos, que es lo que SCRUM-120 construyó—, pero ahora es
    // una función con nombre, probable sin BD y declarada en FIELD_LEVEL_ROLE_GATES.
    if (!seesAllJobs(req.userRole)) {
      const adminOnlyField = adminOnlyJobField(req.body);
      if (adminOnlyField) {
        return res.status(403).json({ error: 'forbidden', required_role: 'admin', field: adminOnlyField });
      }
    }

    const data: any = {};
    let fechaDelSistema = false; // SCRUM-2046: la cita la ha puesto esta ruta, no quien llama
    if (req.body?.status !== undefined) {
      const to = String(req.body.status);
      if (!canTransition(job.status, to)) {
        return res.status(409).json({ error: 'invalid_transition', from: job.status, to });
      }
      data.status = to;
      // SCRUM-2198af · una revisión a medias se puede terminar, pero sabiéndolo: la primera vez se dice lo que falta y no se toca nada.
      if (to === 'terminado' && req.body?.aunqueFalten !== true) {
        const falta = await loQueFaltaDeLaRevision(job);
        if (falta) return res.status(409).json({ error: 'revision_incompleta', ...falta });
      }
      // Agendar exige fecha (L: agendado(scheduledAt)); si no llega, se conserva la existente
      if (to === 'agendado' && req.body?.scheduledAt === undefined && !job.scheduledAt) {
        return res.status(400).json({ error: 'scheduled_at_required' });
      }
      if (to === 'pendiente_agendar') data.scheduledAt = null; // des-programar
      // SCRUM-1900 (obra B): desde que `pendiente_agendar → en_curso` existe, un trabajo puede empezar
      // sin cita. Sin fecha ni en el cuerpo ni en la fila, la de hoy — lo mismo que hace abrir el primer
      // parte (`empezarTrabajoAlAbrirParte`): un `en_curso` sin `scheduledAt` no existe (exportData.ts).
      if (to === 'en_curso' && req.body?.scheduledAt === undefined && !job.scheduledAt) {
        data.scheduledAt = new Date();
        fechaDelSistema = true;
      }
    }
    if (req.body?.scheduledAt !== undefined) {
      const d = req.body.scheduledAt ? new Date(String(req.body.scheduledAt)) : null;
      if (d && isNaN(d.getTime())) return res.status(400).json({ error: 'invalid_date' });
      data.scheduledAt = d;
    }
    if (req.body?.notes !== undefined) data.notes = String(req.body.notes || '').slice(0, 2000) || null;
    // SCRUM-1662 · «Qué hay que hacer» se edita aquí. NO es admin-only: es la tarea del operario
    // (c.21555: «La tarea del operario vive en "Qué hay que hacer"»), operativa como `titulo`. Las
    // que sí pasan a ser solo del jefe son las `notes` de arriba: el 403 lo da `adminOnlyJobField`.
    // Mismo tope que en el alta (2.000, `datosDeTrabajoDirecto`); vacío → `null`, un solo «no consta».
    if (req.body?.queHayQueHacer !== undefined) {
      data.queHayQueHacer = String(req.body.queHayQueHacer || '').trim().slice(0, 2000) || null;
    }
    // ── SCRUM-317 (G2) · el pro pone NOMBRE al Trabajo ──────────────────────────────────
    //
    // `titulo` existía en el modelo desde SCRUM-10 y NINGUNA ruta lo escribía: se rellenaba solo
    // al crear el Job y se quedaba así para siempre (medido en SCRUM-309 §4). Abrirlo aquí es
    // todo lo que hacía falta — cero cambios de schema, que es el único freno duro del proyecto.
    //
    // NO es admin-only, y es deliberado: el nombre del Trabajo es una etiqueta operativa, no una
    // bandera fiscal ni de dinero. Un técnico que está en la obra es quien mejor sabe si esto es
    // «Reforma baño» o «Avería cocina». Las que sí son admin-only siguen donde estaban
    // (`ADMIN_ONLY_JOB_FIELDS`: tipoOperacion, assignedUserId, cerrar).
    //
    // Vacío → `null`, no cadena vacía: así «sin nombre» es UN solo estado y la pantalla no tiene
    // que distinguir `''` de `null` para decidir si pinta el separador.
    if (req.body?.titulo !== undefined) {
      data.titulo = String(req.body.titulo || '').trim().slice(0, 120) || null;
    }
    // ── SCRUM-424 (G3) · el pro escribe la DIRECCIÓN DE LA OBRA ──────────────────────────
    //
    // Misma puerta que abrió SCRUM-317 para `titulo`, por el mismo motivo y con el mismo coste:
    // el campo existe en el modelo desde SCRUM-10 y **ninguna ruta lo escribía**, así que el
    // bloque DÓNDE del rail —con su enlace a mapa, lo que ningún facturador tiene— estaba
    // construido y era INALCANZABLE. Abrirlo aquí es todo lo que hacía falta: cero schema.
    //
    // NO es admin-only, igual que `titulo`: adónde se va a trabajar es un dato operativo, no una
    // bandera fiscal ni de dinero, y el técnico que está en la obra es quien mejor lo sabe.
    //
    // 🔴 SALVO QUE ROMPA UNA FIRMA YA EMITIDA (regla 29). Ver `jobDireccion.ts`: los sobres v:1
    // calculan su `obra` desde `Job.direccion` Y LA LEEN EN VIVO al verificar, así que escribirla
    // hoy dejaría sin verificar un albarán firmado que nadie ha tocado. Se comprueba SOLO cuando
    // el valor CAMBIA de verdad —reenviar el mismo no toca nada y no merece una consulta— y se
    // corta ANTES del `update`, no después.
    if (req.body?.direccion !== undefined) {
      const nueva = normalizarJobDireccion(req.body.direccion);
      if (nueva !== (job.direccion ?? null)) {
        const albaranes = await prisma.albaran.findMany({
          where: { jobId: id, merchantId: req.merchantId! }, // regla 2: siempre por merchant
          select: { numero: true, evidenciaFirma: true },
        });
        const atados = albaranesConFirmaQueDependeDelTrabajo(albaranes);
        if (atados.length) {
          return res.status(409).json({
            error: ERROR_DIRECCION_SELLADA,
            message: MSG_DIRECCION_SELLADA,
            albaranes: atados,
          });
        }
        data.direccion = nueva;
      }
    }
    // SCRUM-650 (T1) · SE ASIGNA A VARIOS. Se admiten las dos formas: `assignedUserIds` (la nueva,
    // una lista) y `assignedUserId` (la de siempre, uno o `null`), que se normaliza a lista de uno.
    // Aceptar las dos es lo que permite que el front migre sin que nada deje de funcionar un dia.
    let asignadosPedidos: number[] | null = null;
    if (req.body?.assignedUserIds !== undefined) {
      asignadosPedidos = normalizarAsignados(req.body.assignedUserIds);
    } else if (req.body?.assignedUserId !== undefined) {
      asignadosPedidos = normalizarAsignados(req.body.assignedUserId);
    }
    if (asignadosPedidos !== null) {
      // 🔴 REGLA 2, UNO A UNO: cada id tiene que ser de ESTE merchant. Validar solo el primero
      // dejaria colar los demas — y con varios asignados eso es la mayoria de la lista.
      for (const uid of asignadosPedidos) {
        const member = await prisma.teamMember.findFirst({ where: { id: uid, merchantId: req.merchantId } });
        if (!member) return res.status(400).json({ error: 'invalid_assignee' });
      }
      // La columna guarda el PRINCIPAL mientras el filtro siga leyendola (paso A). La tabla es la
      // fuente; esto es la copia que el guard vigila.
      data.assignedUserId = principalDe(asignadosPedidos);
    }
    // SCRUM-66 (TRABAJO-4): tipo de operación fiscal. Enum CERRADO (validación estricta);
    // editable siempre mientras el Job esté abierto (el candado real es SCRUM-17). Solo se
    // audita el CAMBIO real (no un PATCH que reenvía el mismo valor).
    let tipoOperacionElegido: string | null = null;
    if (req.body?.tipoOperacion !== undefined) {
      const t = String(req.body.tipoOperacion);
      if (!(JOB_TIPOS_OPERACION as readonly string[]).includes(t)) {
        return res.status(400).json({ error: 'invalid_tipo_operacion' });
      }
      if (t !== job.tipoOperacion) {
        data.tipoOperacion = t;
        tipoOperacionElegido = t;
      }
    }

    // 🔴 LOS DOS SITIOS, EN LA MISMA TRANSACCION. Si una de las dos escrituras se quedara fuera,
    // la discrepancia que `discrepanciaDeAsignacion` prohibe se produciria sola — y el guard
    // estaria vigilando un invariante que el propio codigo rompe.
    let asignadosAntes: number[] = [];
    // SCRUM-2198af · terminada, dejó de contar como visita abierta y se ha podido crear otra: se mira y se escribe bajo el mismo cerrojo.
    const vuelve = data.status === 'en_curso' && job.status === 'terminado' && job.maintenancePlanId != null;
    const updated = asignadosPedidos === null
      ? vuelve
        ? await prisma.$transaction(async (tx) => ((await hayOtraVisitaAbierta(tx, job)) ? null : tx.job.update({ where: { id }, data })))
        : await prisma.job.update({ where: { id }, data })
      : await prisma.$transaction(async (tx) => {
        if (vuelve && (await hayOtraVisitaAbierta(tx, job))) return null;
        const j = await tx.job.update({ where: { id }, data });
        // SCRUM-2046 · ANTES de escribir: `escribirAsignados` borra la lista. Y después del `update` de
        // arriba, que ya tiene la fila del trabajo: dos guardados a la vez no leen el mismo «antes».
        asignadosAntes = await leerAsignados(tx as unknown as ClienteDeAsignacion, id, job.assignedUserId);
        await escribirAsignados(tx as unknown as ClienteDeAsignacion, id, asignadosPedidos as number[]);
        return j;
      });
    if (!updated) return res.status(409).json({ error: 'visit_already_open', message: MSG_OTRA_VISITA_ABIERTA });
    // SCRUM-66: traza de que la decisión fiscal la tomó el usuario (caveat del ticket).
    // teamMemberId = quien edita (null = propietario/admin). Fire-and-forget como el resto.
    if (tipoOperacionElegido) {
      recordAudit({
        merchantId: req.merchantId,
        teamMemberId: req.teamMemberId ?? null,
        action: 'tipo_operacion_elegido',
        entityType: 'job',
        entityId: id,
        meta: { tipoOperacion: tipoOperacionElegido },
      });
    }
    // SCRUM-2046 · EL HISTORIAL DEL TRABAJO: lo que ha cambiado de verdad, ya guardado. La fecha que pone
    // esta misma ruta al empezar sin cita no se apunta: nadie ha movido una cita.
    const cambios = cambiosDelTrabajo({
      ...(asignadosPedidos !== null ? { tecnicos: { antes: asignadosAntes, despues: asignadosPedidos } } : {}),
      ...(data.status !== undefined ? { estado: { antes: job.status, despues: data.status } } : {}),
      ...(data.scheduledAt !== undefined && !fechaDelSistema ? { cita: { antes: job.scheduledAt, despues: data.scheduledAt } } : {}),
    });
    for (const { action, meta } of cambios) {
      recordAudit({ merchantId: req.merchantId, teamMemberId: req.teamMemberId ?? null, action, entityType: 'job', entityId: id, meta });
    }
    return res.json(trabajoParaElRol(await serializeJob(updated), req.userRole)); // SCRUM-1662
  } catch (err: any) {
    console.error('[PATCH /admin/jobs/:id]', err?.message || err);
    return res.status(500).json({ error: 'internal_error' });
  }
});

// GET /admin/jobs/:id/ics — "Añadir a mi calendario" (spec: .ics, NO OAuth)
router.get('/:id/ics', async (req, res) => {
  try {
    const id = Number(req.params.id);
    if (!cabeEnColumnaInt(id)) return res.status(400).json({ error: 'invalid_id' });
    const job = await prisma.job.findFirst({ where: { id, merchantId: req.merchantId } });
    if (!job) return res.status(404).json({ error: 'not_found' });
    // SCRUM-1390b: la misma comprobación que `GET /:id` (SCRUM-23). Sin ella, un técnico que no
    // puede abrir el Trabajo de otro se bajaba su cita, con el cliente y las notas dentro.
    if (seesOnlyOwnJobs(req.userRole) && job.operarioId !== req.teamMemberId) {
      if (!(await asignadoAlTecnico(req.merchantId!, job.id, req.teamMemberId))) { // SCRUM-1706
        return res.status(404).json({ error: 'not_found' });
      }
    }
    if (!job.scheduledAt) return res.status(409).json({ error: 'not_scheduled' });

    const s = await serializeJob(job);
    const dt = (d: Date) => d.toISOString().replace(/[-:]/g, '').replace(/\.\d{3}Z$/, 'Z');
    const start = new Date(job.scheduledAt);
    const end = new Date(start.getTime() + 2 * 3600_000); // bloque de 2 h por defecto
    // SCRUM-1444h · `numeroVisible` ya trae su almohadilla y su revisión; sin número, el id de siempre.
    const summary = `Trabajo: ${s.customer?.name || 'Cliente'}${s.quote ? ` · Presupuesto ${s.quote.numeroVisible ?? `#${s.quote.number}`}` : ''}`;
    const descripcion = descripcionDelCalendario(job, req.userRole);
    const escText = (t: string) => t.replace(/\\/g, '\\\\').replace(/;/g, '\\;').replace(/,/g, '\\,').replace(/\r?\n/g, '\\n');
    const ics = [
      'BEGIN:VCALENDAR',
      'VERSION:2.0',
      'PRODID:-//YaQu//Jobs//ES',
      'BEGIN:VEVENT',
      `UID:job-${job.id}@yaqu.app`,
      `DTSTAMP:${dt(new Date())}`,
      `DTSTART:${dt(start)}`,
      `DTEND:${dt(end)}`,
      `SUMMARY:${escText(summary)}`,
      // SCRUM-1662 (c.21555) · el jefe, sus notas; el operario, «Qué hay que hacer».
      ...(descripcion ? [`DESCRIPTION:${escText(descripcion)}`] : []),
      'END:VEVENT',
      'END:VCALENDAR',
    ].join('\r\n');
    res.setHeader('Content-Type', 'text/calendar; charset=utf-8');
    res.setHeader('Content-Disposition', `attachment; filename="trabajo-${job.id}.ics"`);
    return res.send(ics);
  } catch (err: any) {
    console.error('[GET /admin/jobs/:id/ics]', err?.message || err);
    return res.status(500).json({ error: 'internal_error' });
  }
});

// POST /admin/jobs/:id/albaranes — SCRUM-14: crea un albarán en borrador colgando
// del Trabajo (un albarán por visita/entrega; el Trabajo acumula N). El número
// ALB-YYYY-NNN se reserva DENTRO de la transacción del create (sin huecos).
router.post('/:id/albaranes', async (req, res) => {
  try {
    const id = Number(req.params.id);
    if (!cabeEnColumnaInt(id)) return res.status(400).json({ error: 'invalid_id' });
    const job = await prisma.job.findFirst({ where: { id, merchantId: req.merchantId } });
    if (!job) return res.status(404).json({ error: 'not_found' });
    // 🔴 SCRUM-849 · LA MISMA COMPROBACION QUE `GET /:id`, QUE AQUI NO ESTABA.
    // Sin esto, un tecnico no podia ABRIR el Trabajo de otro (404 desde SCRUM-23) y si podia
    // ESCRIBIR en el. Los MISMOS ejes que la lectura de ESTE recurso (`GET /:id`), nunca mas: desde
    // SCRUM-1706 la lectura mira los tres (autor dentro del `if`, asignado en `asignadoAlTecnico`).
    if (seesOnlyOwnJobs(req.userRole) && job.operarioId !== req.teamMemberId) {
      if (!(await asignadoAlTecnico(req.merchantId!, job.id, req.teamMemberId))) { // SCRUM-1706
        return res.status(404).json({ error: 'not_found' });
      }
    }

    // SCRUM-1712: valorar el albarán es del admin. Después de la pertenencia (lo ajeno sigue en 404)
    // y antes de validar nada: con un solo campo de precio, la petición ENTERA se rechaza.
    if (!seesAllJobs(req.userRole)) {
      const campoAdmin = adminOnlyAlbaranField({ modoValoracion: req.body?.modoValoracion, lineas: req.body?.lineas, parteId: req.body?.parteId });
      if (campoAdmin) {
        return res.status(403).json({ error: 'forbidden', required_role: 'admin', field: campoAdmin });
      }
    }

    // SCRUM-257 · UN ALBARÁN NACE DE UN PRESUPUESTO (decisión 1 del fundador, 2-ago-2026).
    //
    // El guard formaliza un invariante que YA se cumple de facto: la única vía de creación de
    // `Job` en todo `src/` es `job.service.ts` al aceptar un presupuesto, y siempre fija
    // `quoteId`. No hay endpoint de trabajo manual, así que hoy no rompe ningún camino
    // alcanzable — lo que hace es cerrar la puerta antes de que alguien la abra sin mirar.
    //
    // Efecto lateral consciente y aceptado en el ticket: cierra el «trabajo manual» futuro que
    // `Job.quoteId` nullable dejaba preparado. Es coherente con la decisión 1, no un descuido.
    //
    // El `message` va porque sin él el dashboard enseñaría el código crudo — `apiRequest` cae al
    // identificador cuando no hay texto, que es el defecto que cerró SCRUM-275 en /login.html.
    // 🔴 SCRUM-684 · ACOTADO, NO RETIRADO. Decisión del fundador: una avería abierta como
    // TRABAJO DIRECTO (SCRUM-651) SÍ puede entregar albarán — «nadie presupuesta una urgencia» y
    // «hay que dejar papel al irse» (ALB-02) son la MISMA escena. Lo que sigue devolviendo 409 es
    // el caso donde la falta de presupuesto de verdad importa: una línea que dice venir de uno.
    // El motivo entero, medido, en `albaranSinPresupuesto.ts`.
    const vOrigen = veredictoAlbaranSinPresupuesto(job.quoteId != null, req.body?.lineas);
    if (!vOrigen.ok) {
      return res.status(409).json({ error: vOrigen.error, message: vOrigen.message });
    }

    // SCRUM-1695 · «Hacer albarán con este parte»: la oficina nombra el parte. Sin él, todo como antes.
    const parteIdPedido = req.body?.parteId === undefined || req.body.parteId === null ? null : Number(req.body.parteId);
    if (parteIdPedido !== null && !cabeEnColumnaInt(parteIdPedido)) return res.status(400).json({ error: 'invalid_id' });

    // SCRUM-65: modo de valoración al crear (default SIN_VALORAR = comportamiento de siempre).
    let modoValoracion: AlbaranModoValoracion = 'SIN_VALORAR';
    if (req.body?.modoValoracion !== undefined) {
      const m = String(req.body.modoValoracion);
      if (!ALBARAN_MODOS_VALORACION.includes(m as AlbaranModoValoracion)) {
        return res.status(400).json({ error: 'modo_valoracion_invalido' });
      }
      modoValoracion = m as AlbaranModoValoracion;
    }

    // Líneas iniciales opcionales; si llegan, se validan contra el modo (condición 4 del OK + SCRUM-65)
    let lineas: any[] = [];
    if (req.body?.lineas !== undefined) {
      // SCRUM-367: el rango de `quoteLineIndex` se valida contra el presupuesto REAL, no contra
      // lo que diga el cliente. Un enlace roto es peor que ninguno: C6 se lo creería.
      const nLineasQuote = await contarLineasDePresupuesto(job.id, req.merchantId!);
      const v = validarLineas(req.body.lineas, modoValoracion, nLineasQuote);
      if (!v.ok) return res.status(400).json({ error: 'lineas_invalidas', message: v.error });
      lineas = v.lineas;
    }
    // SCRUM-1740 (c.21982) · SIN `lineas` en el cuerpo y sin valorar: si el ÚLTIMO parte del trabajo
    // está FIRMADO, el borrador nace con sus líneas (concepto y cantidad, sin precios). Quien manda
    // `lineas` —aunque sea `[]`— decide él; VALORADO nace como siempre. El porqué, en el módulo.
    // «Último» = el de id mayor del trabajo (del merchant, regla 2); el módulo decide si precarga.
    let precarga = null as PrecargaDelParte | null;
    if (parteIdPedido === null && req.body?.lineas === undefined && modoValoracion === 'SIN_VALORAR') {
      const ultimoParte = await prisma.parteTrabajo.findFirst({
        where: { merchantId: req.merchantId, jobId: job.id },
        orderBy: { id: 'desc' },
        // SCRUM-1914 · `invoiceId` va: sin él, el módulo no puede saber que el parte ya está facturado.
        select: { id: true, numero: true, estado: true, invoiceId: true, lineas: true },
      });
      // SCRUM-1914 ④ · ¿algún albarán que salió de este parte ya está facturado? Por las DOS vías: la
      // recapitulativa (`Albaran.invoiceId`) y el libro de lo facturado (`convertir-en-factura`, también
      // parcial). Solo si el parte firmado sin facturar iba a precargar: es la única vez que importa.
      let albaranFacturado = false;
      if (ultimoParte && ultimoParte.estado === 'firmado' && ultimoParte.invoiceId == null) {
        albaranFacturado = await algunAlbaranDelParteFacturado(prisma, { merchantId: req.merchantId!, parteId: ultimoParte.id });
      }
      precarga = precargaDelParte(ultimoParte ? { ...ultimoParte, albaranFacturado } : null);
      if (precarga) lineas = precarga.lineas;
    }
    const notas = req.body?.notas !== undefined ? String(req.body.notas || '').slice(0, 2000) || null : null;
    // SCRUM-593 (DOC-03): el texto de cabecera se lee EXACTAMENTE igual que `notas`, su campo
    // hermano del mismo documento — mismo tope, misma regla de vacío→NULL. Dos formas de leer
    // el mismo tipo de campo acaban divergiendo (es la lección de SCRUM-424 con `lugarEntrega`).
    const docHeaderText = req.body?.docHeaderText !== undefined
      ? String(req.body.docHeaderText || '').slice(0, 2000) || null : null;

    // SCRUM-607 (ALB-02) · el interruptor del papel, TAMBIEN al crear. Si el PATCH lo guardara y
    // el create no, marcar la casilla al dar de alta se perderia en silencio — que es el defecto
    // que SCRUM-424 cazo aqui mismo con la fecha de entrega.
    //
    // Booleano ESTRICTO, igual que en el PATCH: un `Boolean()` convertiria la cadena "false" en
    // `true`, y en este campo eso significa ensenar los precios de alguien a su cliente.
    if (req.body?.ocultarPreciosEnDocumento !== undefined
        && typeof req.body.ocultarPreciosEnDocumento !== 'boolean') {
      return res.status(400).json({ error: 'ocultar_precios_invalido' });
    }
    const ocultarPreciosEnDocumento = req.body?.ocultarPreciosEnDocumento === true;

    // SCRUM-424 · la fecha de entrega, con el MISMO criterio que el PATCH: admite vaciarse
    // (undefined o '' -> null, el documento puede no tenerla) y una ilegible NO se guarda como
    // hoy en silencio: se rechaza. Inventar una fecha de entrega es el defecto de SCRUM-397.
    let fechaEntregaAlCrear: Date | null = null;
    if (req.body?.fechaEntrega !== undefined && String(req.body.fechaEntrega ?? '').trim() !== '') {
      const d = new Date(String(req.body.fechaEntrega).trim());
      if (isNaN(d.getTime())) return res.status(400).json({ error: 'invalid_date' });
      fechaEntregaAlCrear = d;
    }

    // ── SCRUM-358 (H3) · EL ALTA, IDEMPOTENTE ────────────────────────────────────────────
    //
    // La clave la acuña el CLIENTE al pulsar crear (una vez, y se persiste con el elemento de la
    // cola: si se acuñara otra vez al reintentar no habría idempotencia ninguna). Aquí solo se
    // valida y se pregunta al constraint. El porqué de cada decisión, en `albaranIdempotencia.ts`.
    const claveNorm = normalizarClaveIdempotencia(req.body?.claveIdempotencia);
    if (!claveNorm.ok) return res.status(400).json({ error: claveNorm.error, message: claveNorm.message });
    const clave = claveNorm.clave;

    const viaja = (campo: string): boolean => req.body?.[campo] !== undefined; // SCRUM-1762bs
    const contenido = {
      jobId: job.id, modoValoracion, lineas, notas,
      lugarEntrega: viaja('lugarEntrega') ? normalizarLugarEntrega(req.body.lugarEntrega) : undefined,
      fechaEntrega: viaja('fechaEntrega') ? fechaEntregaAlCrear : undefined,
      docHeaderText: viaja('docHeaderText') ? docHeaderText : undefined,
      ocultarPreciosEnDocumento: viaja('ocultarPreciosEnDocumento') ? ocultarPreciosEnDocumento : undefined,
    };
    let repetida = false;

    const albaran = await prisma.$transaction(async (tx) => {
      // 🔴 EL CERROJO SE TOMA ANTES DE MIRAR LA CLAVE. Es el mismo de la serie y la misma sección
      // crítica: si la comprobación viviera fuera, dos reintentos simultáneos pasarían los dos el
      // «no la he visto» y se llevarían DOS números.
      await tomarCerrojoDeSerie(tx, req.merchantId!);
      // SCRUM-2013 · y el del TRABAJO: contra un DELETE /admin/jobs/:id simultáneo, o el albarán nace y el
      // borrado lo ve (409), o el trabajo ya no está y no se reserva número ni nace nada (404 de abajo).
      await bloquearTrabajoParaHijo(tx, job.id, req.merchantId!);

      // SCRUM-1695 · el parte elegido. Si la oficina no manda `lineas`, el
      // parte decide líneas Y modo (valorado entero → VALORADO). Lo que ya no se puede hacer con él se
      // comprueba DESPUÉS de la clave: el reintento de un alta que entró recibe su albarán, no un 409.
      const parte = parteIdPedido === null
        ? null
        : await leerParteParaAlbaran(tx, { merchantId: req.merchantId!, jobId: job.id, parteId: parteIdPedido });
      if (parte && req.body?.lineas === undefined) {
        const suya = precargaDeEsteParte(parte);
        precarga = suya;
        contenido.lineas = lineas = suya.lineas;
        contenido.modoValoracion = modoValoracion = suya.modoValoracion;
      }

      if (clave) {
        // La pregunta al CONSTRAINT, por el nombre que Prisma le da al índice: si el índice
        // cambiara de forma, esto no compilaría. No se captura el `P2002` — una sentencia fallida
        // aborta la transacción entera (ver el módulo).
        const yaExiste = await tx.albaran.findUnique({
          where: { merchantId_claveIdempotencia: { merchantId: req.merchantId!, claveIdempotencia: clave } },
        });
        if (yaExiste) {
          const cmp = compararAlta(
            {
              jobId: yaExiste.jobId, modoValoracion: yaExiste.modoValoracion, lineas: yaExiste.lineas, notas: yaExiste.notas,
              lugarEntrega: yaExiste.lugarEntrega, fechaEntrega: yaExiste.fechaEntrega,
              docHeaderText: yaExiste.docHeaderText, ocultarPreciosEnDocumento: yaExiste.ocultarPreciosEnDocumento,
            },
            contenido,
          );
          // SCRUM-1695 · la misma clave para OTRO parte no es un reintento, aunque sus líneas coincidan.
          if (parte && yaExiste.parteId !== parte.id) throw new ClaveIdempotenciaReutilizadaError(clave, yaExiste.numero, ['las líneas']);
          if (!cmp.mismo) throw new ClaveIdempotenciaReutilizadaError(clave, yaExiste.numero, cmp.diferencias);
          // 🔴 SE DEVUELVE EL ORIGINAL Y **NO SE RESERVA NÚMERO**. Reservarlo aquí lo dejaría
          // consumido y sin documento: un hueco en la serie abierto por la propia idempotencia.
          repetida = true;
          return yaExiste;
        }
      }

      if (parte) await reclamarParteParaAlbaran(tx, req.merchantId!, parte); // SCRUM-1695: antes de gastar número
      const numero = await allocateAlbaranNumber(tx, req.merchantId!);
      return tx.albaran.create({
        data: {
          merchantId: req.merchantId!,
          jobId: job.id,
          numero,
          modoValoracion,
          lineas,
          // SCRUM-1914 · el parte del que salieron las líneas (null si no precargó). La columna existía
          // en las tres bases (SCRUM-1876b) y nadie la escribía: sin ella no se sabe qué albarán vino
          // de qué parte.
          parteId: precarga ? precarga.parteId : null,
          ...(parte ? { parteId: parte.id } : {}), // SCRUM-1695: también con las líneas editadas por la oficina
          notas,
          // SCRUM-593 (DOC-03): si el PATCH lo guarda y el create no, lo que el profesional
          // teclea al crear se pierde EN SILENCIO — el defecto entero de SCRUM-424.
          docHeaderText,
          // SCRUM-607 (ALB-02): ver arriba.
          ocultarPreciosEnDocumento,
          // ── SCRUM-424 · LO QUE SE ESCRIBE AL CREAR SE PERDÍA EN SILENCIO ──────────────────
          //
          // El PATCH guarda `lugarEntrega` y `fechaEntrega` (albaranes.routes.ts:474-486) y este
          // create NO los escribía: **cero apariciones**. El campo está pintado, con su rótulo
          // aprobado, y lo que el profesional teclea al crear no llegaba a la fila.
          //
          // 🔴 Y NO ES «UN CAMPO MÁS»: `lugarEntrega` entra en el HASH DEL SOBRE v:2. Un albarán
          // creado y firmado sin él queda **SELLADO** sin él, y sellado no se edita (regla 29). No
          // es un dato que se pueda añadir después.
          //
          // Se lee IGUAL que en el PATCH —mismo helper, mismas reglas— en vez de inventar una
          // segunda forma: `normalizarLugarEntrega` (vacío → NULL, **nunca** el domicilio fiscal).
          // Dos formas de leer el mismo campo acaban divergiendo.
          lugarEntrega: normalizarLugarEntrega(req.body?.lugarEntrega),
          fechaEntrega: fechaEntregaAlCrear,
          claveIdempotencia: clave,
        },
      });
    });

    // 🔴 «CON CLAVE» Y «SIN CLAVE» NO PUEDEN DAR LA MISMA SALIDA, y por eso la respuesta lo dice.
    //
    // Un alta sin clave NO falla —los clientes de hoy no la mandan y los albaranes históricos no
    // la tienen— pero **tampoco puede pasar en silencio**: si el día de mañana la cola dejara de
    // enviarla por un fallo suyo, todo seguiría en verde y la idempotencia estaría apagada sin
    // que nadie lo notara. `idempotencia` es lo que distingue las tres situaciones.
    //
    // Y la REPETICIÓN devuelve **200, no 201**: se está entregando un albarán que ya existía, no
    // creando uno. Tampoco un 409 —eso le diría al profesional que salió mal algo que salió
    // bien—; el cuerpo es el albarán original, que es lo que la cola necesita para cerrar su
    // elemento.
    const idempotencia = !clave ? 'no_solicitada' : repetida ? 'repetida' : 'aplicada';
    // SCRUM-1707 (c.21547 Q2) · al operario, sin precios — la misma regla que las rutas del albarán.
    // SCRUM-1740 · `precargaDelParte` dice de qué parte salieron las líneas (null = no precargó).
    const resumenPrecarga = precarga
      ? { parteId: precarga.parteId, numero: precarga.numero, lineas: precarga.lineas.length, omitidas: precarga.omitidas }
      : null;
    return res.status(repetida ? 200 : 201).json({ ...albaranParaElRol(serializeAlbaran(albaran), req.userRole), precargaDelParte: resumenPrecarga, idempotencia });
  } catch (err: any) {
    // SCRUM-358: misma clave con contenido DISTINTO. No es un fallo del servidor: es que la
    // etiqueta está puesta a dos cosas, y hay que decirlo con los dos documentos delante.
    if (err instanceof ClaveIdempotenciaReutilizadaError) {
      return res.status(409).json({
        error: ERROR_CLAVE_REUTILIZADA,
        // El número del original va DENTRO del texto, no solo en el campo de al lado: el
        // profesional lee el mensaje, no el JSON (asesor, 11-ago-2026).
        message: msgClaveReutilizada(err.numeroOriginal),
        numeroOriginal: err.numeroOriginal,
        diferencias: err.diferencias,
      });
    }
    // SCRUM-2013 · el trabajo se borró mientras esperábamos su cerrojo: el mismo «no existe» de arriba.
    if (err instanceof TrabajoDesaparecidoError) return res.status(404).json({ error: 'not_found' });
    if (err instanceof ParteNoDaAlbaranError) return res.status(err.status).json({ error: err.codigo }); // SCRUM-1695
    console.error('[POST /admin/jobs/:id/albaranes]', err?.message || err);
    // SCRUM-728 · el cerrojo de serie no dio turno a tiempo. No es un fallo del servidor ni del
    // profesional: es cola. La transaccion se deshizo entera —ni documento, ni numero consumido—,
    // asi que repetir la misma accion unos segundos despues sale bien.
    if (esCerrojoSaturado(err)) return res.status(ESTADO_CERROJO_SATURADO).json(cuerpoCerrojoSaturado());
    return res.status(500).json({ error: 'internal_error' });
  }
});

// SCRUM-1027 · mismo marcador que `albaranes.routes.ts:MICROCOPY_PENDIENTE_290` e
// `invoicesAdmin.routes.ts:MICROCOPY_PENDIENTE_308` — el TEXTO es lo que reconoce
// `sinMarcadorPendiente.ts`, no el nombre de la constante. Regla 30: lo firma el fundador.
const MICROCOPY_PENDIENTE_1027 = '[PENDIENTE microcopy oficial]';

// POST /admin/jobs/:id/collect-rest — A13.3: EL momento de dinero.
// terminado + tramo pendiente → genera la factura del resto (misma maquinaria
// getNextBillingStage del accept) y envía payment_request. V2: SIEMPRE acción
// del pro; jamás automático.
// SCRUM-55 (absorbe SCRUM-54, D2): emitir factura + payment_request es dinero →
// admin. Era el objetivo ORIGINAL de SCRUM-54, cuyo fix acabó por error solo en
// consolidar-albaranes; esta se quedó abierta. Aquí se cierra con evidencia.
router.post('/:id/collect-rest', requireRole('admin'), async (req, res) => {
  try {
    const id = Number(req.params.id);
    if (!cabeEnColumnaInt(id)) return res.status(400).json({ error: 'invalid_id' });
    const visto = leerPlazoVisto({ quoteId: req.body?.quoteId, tramo: req.body?.tramo, importe: req.body?.importe }, true); // SCRUM-2202f
    if (visto === undefined) return res.status(400).json({ error: 'invalid_tramo' });
    const job = await prisma.job.findFirst({ where: { id, merchantId: req.merchantId } });
    if (!job) return res.status(404).json({ error: 'not_found' });
    if (job.status !== 'terminado') {
      return res.status(409).json({ error: 'job_not_finished', message: 'Marca el trabajo como terminado para cobrar el resto.' });
    }

    // ─────────────────────────────────────────────────────────────────────────
    // SCRUM-195 (rebanada 2) · AQUÍ ESTABA LA TRAMPA, y merece leerse entera.
    //
    // Antes: `if (!job.quoteId) return 409 job_without_quote`, y luego el plan del quote
    // apuntado por `job.quoteId`. Con 1:N **ese guard NO salta**, porque `job.quoteId` sigue
    // apuntando al original. Así que la ruta cobraba el resto del ORIGINAL e ignoraba el
    // adicional: **fallaba de menos, callando**.
    //
    // Y el caso peor no era ése. Con el original YA cobrado entero y un adicional pendiente,
    // esta ruta devolvía `nothing_pending`: el pro no podía cobrar lo que le deben, y el
    // mensaje decía que no quedaba nada. Dinero real, con la puerta cerrada por un guard que
    // preguntaba por el objeto equivocado.
    //
    // Ahora se pregunta por el CONJUNTO. El 409 de «sin presupuesto» solo procede si el
    // Trabajo no tiene NINGUNO — que es lo que ese error siempre quiso decir.
    //
    // SCRUM-1027 · `merchant: true` se añade AQUÍ (no una consulta aparte) para el gate de abajo:
    // los presupuestos de este Trabajo son todos del MISMO merchant (`merchantId: req.merchantId`
    // en el `where`), así que el primero ya trae el dato que hace falta, sin un viaje más.
    const quotesConPlan = await prisma.quote.findMany({
      where: {
        merchantId: req.merchantId, // regla 2
        OR: [{ jobId: job.id }, ...(job.quoteId != null ? [{ id: job.quoteId }] : [])],
      },
      include: { Invoice: { select: SELECT_FACTURA_DEL_PLAN }, merchant: true },
    });
    if (quotesConPlan.length === 0) return res.status(409).json({ error: 'job_without_quote' });

    // SCRUM-1027 · regla 24 (enmienda SCRUM-612c): con el interruptor en OFF, en España, no se
    // emite NINGÚN documento ni se cobra por YaQu. Sin este gate, `allocateInvoiceNumber` seguiría
    // rechazando el modo `receipt` (SCRUM-1027, punto único), pero DESPUÉS de que esta ruta ya
    // hubiera contado el tramo y abierto la transacción — y el rechazo saldría como 500, no 409.
    // Mismo patrón EXACTO que `/consolidar-albaranes` (línea ~1580 de este fichero).
    if (!quotesConPlan[0].merchant) return res.status(404).json({ error: 'not_found' });
    if (getEmissionMode(quotesConPlan[0].merchant) === 'receipt') {
      return res.status(409).json({ error: 'facturacion_no_disponible', message: MICROCOPY_PENDIENTE_1027 });
    }

    // ORIGINAL primero, adicionales después por id: el orden es determinista a propósito —
    // «cobrar el resto» tiene que emitir siempre el mismo tramo si se pulsa dos veces.
    //
    // SCRUM-1365 · SÓLO LOS ACEPTADOS. `quotesConPlan` trae los presupuestos del Trabajo del estado
    // que sean, y sin este filtro un BORRADOR con tramo pendiente salía elegido: se emitía la
    // factura de algo que el cliente no ha aceptado. El criterio es EL de `dineroDelTrabajo.ts`
    // (SCRUM-1355, las cinco lecturas), no una copia. Un Trabajo que sólo tiene presupuestos sin
    // aceptar responde lo mismo que uno sin presupuesto: para cobrar, no tiene ninguno.
    const quotesAceptados = quotesConPlan.filter(presupuestoAceptado);
    if (quotesAceptados.length === 0) return res.status(409).json({ error: 'job_without_quote' });
    // SCRUM-2195 · una anulada o rectificada entera deja libre su tramo, y solo el suyo.
    const rectificadas = await rectificadasEntre(req.merchantId, quotesAceptados.flatMap((q) => q.Invoice));
    const conPendiente = primeroConTramoPendiente(quotesAceptados, job.quoteId, resolveBillingPlan, rectificadas);
    const ordenados = [
      ...quotesAceptados.filter((q) => q.id === job.quoteId),
      ...quotesAceptados.filter((q) => q.id !== job.quoteId).sort((a, b) => a.id - b.id),
    ];

    // Sin ninguno pendiente, el motivo se explica con el plan del ORIGINAL, que es el que el
    // pro reconoce (`no_billing_plan` vs `nothing_pending`, SCRUM-151).
    const quote = conPendiente ?? ordenados[0];
    const plan = resolveBillingPlan(quote); // SCRUM-27: custom o preset
    const emitted = tramosDelPlan(quote, quote.Invoice, rectificadas).siguiente ?? plan.length;
    if (!conPendiente) {
      // SCRUM-151: con plan VACÍO (MANUAL/SIN_CONDICIONES) el mensaje de siempre mentía — no es
      // que no QUEDE tramo, es que nunca los hubo. Ahora también cambia el CÓDIGO en ese caso
      // (`no_billing_plan`), porque es otra condición; el de "ya se cobró todo" sigue siendo
      // `nothing_pending`, que es el de esta ruta desde siempre.
      //
      // ⚠️ `motivoSinTramo` devuelve {error, message}: aquí se ESPARCE. Pasarlo como
      // `message: motivoSinTramo(plan)` metía el objeto entero dentro del mensaje, y TypeScript
      // no lo veía porque el cuerpo del JSON es `any`.
      return res.status(409).json(motivoSinTramo(plan, 'nothing_pending'));
    }
    const isCustomPlan = Array.isArray((quote as any).customBillingPlan) && (quote as any).customBillingPlan.length > 0;
    // SCRUM-141: líneas del tramo primero, importe DERIVADO de ellas (el total es consecuencia de
    // las líneas). Antes venía de `distributeStageAmounts` con las líneas escaladas aparte: el
    // desfase de redondeo acababa sellado en la huella VeriFactu. Ver invoiceLines.service.ts.
    const quoteLines = lineasParaFacturar(quote); // SCRUM-887: el dto de línea, aplicado
    // SCRUM-887 · un C no factura (la pieza deja sus líneas a 0). Antes del portón, para decir POR QUÉ.
    if (tieneDescuentoGlobalConVariosIva(quote)) {
      return res.status(409).json({ error: ERROR_DESCUENTO_GLOBAL_VARIOS_IVA, message: COPY_FACTURAR_CON_DESCUENTO_GLOBAL_VARIOS_IVA });
    }

    // SCRUM-814 · el tramo se DERIVA del recuento, para poder recalcularlo DENTRO del cerrojo.
    // Misma forma exacta que `quotesAdmin.routes.ts`: un solo patrón para los tres caminos.
    const tramoTrasEmitidas = (n: number) => {
      const stage = plan[n] ?? null;
      if (!stage) return null;
      const scaledLines = stageLinesReconciled(
        quoteLines, plan, stage.index, distributeStageAmounts(quote.total, plan)[stage.index],
      );
      return { stage, scaledLines, amount: grossOfLines(scaledLines) };
    };
    const tramoPrevio = tramoTrasEmitidas(emitted);
    if (!tramoPrevio) return res.status(409).json(motivoSinTramo(plan, 'nothing_pending'));
    const scaledLines = tramoPrevio.scaledLines;

    // SCRUM-246 · ANTES de pedir número. Si no hay nada que cobrar, no se emite y la serie
    // ni se entera: comprobarlo DESPUÉS obligaría a modificar una factura ya numerada o a
    // deshacerla, y deshacer es lo que crea el hueco que hay que justificar ante Hacienda.
    exigirLineasFacturables(scaledLines);
    // SCRUM-771 · y que el tipo de IVA EXISTA. Mismo sitio y misma razón que la línea de
    // arriba: ANTES de pedir número, nunca después. Deriva de `invalidTipoIva`; aquí no
    // hay segunda lista de tipos. El emisor no lo comprueba, y no se toca (regla 38).
    exigirTiposDeIvaEmitibles(scaledLines);

    // SCRUM-729 · fuera de la transacción a propósito: aquí el cerrojo de serie se toma en la
    // PRIMERA línea de la tx (SCRUM-814), así que cualquier lectura de dentro se serializa.
    const clienteCongelado = await congelarCliente(prisma, quote.merchantId, quote.customerId);
    // SCRUM-665 · idem para el emisor. `quote.merchant` ya viene completo por el `include: {
    // merchant: true }` de SCRUM-1027 (arriba, con `quotesConPlan`): sin viaje nuevo. Ya se gateó
    // arriba (`if (!quotesConPlan[0].merchant) return 404`): todo `quotesConPlan` comparte
    // `merchantId: req.merchantId` (mismo `where`), así que si el primero tiene merchant, éste
    // también — no hace falta un segundo 404 sin mensaje para el mismo hecho.
    const emisorCongelado = congelarEmisorDesdeFicha(quote.merchant!);

    const invoice = await prisma.$transaction(async (tx) => {
      // ── SCRUM-814 · EL CERROJO PRIMERO, Y EL RECUENTO DENTRO ─────────────────────────────
      //
      // «Cobrar el resto» pulsado dos veces emitía DOS FACTURAS DEL MISMO TRAMO: `emitted` se
      // contó arriba, fuera de la transacción, y envolver la creación no protege una decisión
      // tomada antes de abrirla. Mismo arreglo y mismo cerrojo que `quotesAdmin.routes.ts`:
      // `tomarCerrojoDeSerie` es el `pg_advisory_xact_lock(SERIE_LOCK_NS, merchantId)` de
      // SCRUM-234/728, re-entrante, que `allocateInvoiceNumber` vuelve a tomar más abajo.
      //
      // Y ANTES de pedir número: si el tramo se agotó mientras esperábamos se sale por el
      // `return null` sin haber escrito una fila, así que no hay número que deshacer — y
      // deshacer es lo que crea el hueco en la serie que hay que justificar ante Hacienda.
      await tomarCerrojoDeSerie(tx, quote.merchantId);
      await exigirPlazosVigentes(tx, quote, plan); // SCRUM-1986m
      const emitidasAhora = await tramoQueToca(tx, quote, await tx.invoice.count({
        where: { quoteId: quote.id, merchantId: quote.merchantId }, // regla 2: scoped
      }), rectificadas); // SCRUM-2195
      const tramo = tramoTrasEmitidas(emitidasAhora);
      if (!tramo) return null;   // el plan se agotó mientras esperábamos: 409 fuera
      exigirPlazoVisto(visto, quote, plan, emitidasAhora); // SCRUM-2202f

      // Las mismas dos puertas, sobre las líneas que de verdad se van a emitir: si la carrera
      // movió el tramo, éstas juzgan OTRAS líneas.
      exigirLineasFacturables(tramo.scaledLines);
      exigirTiposDeIvaEmitibles(tramo.scaledLines);

      const invoiceNumber = await allocateInvoiceNumber(tx, quote.merchantId, {
        camino: 'C2', actor: actorDeRequest(req),
      });
      return crearFacturaEmitida(tx, clienteCongelado, emisorCongelado, {
        merchantId: quote.merchantId,
        customerId: quote.customerId,
        quoteId: quote.id,
        number: invoiceNumber,
        type: 'F1',
        total: tramo.amount.toFixed(2),
        stageLabel: isCustomPlan ? tramo.stage.label : null, // SCRUM-27: etiqueta congelada (solo custom)
        docFooterText: quote.docFooterText ?? null, // SCRUM-1787l (c.22345 ②⑤): las Observaciones; la cabecera NO
        payMethods: formasDePagoACongelar({ presupuesto: quote, merchant: quote.merchant, importe: Number(tramo.amount), moneda: quote.currency.toUpperCase() }) ?? undefined, // SCRUM-1805 (c.22404, c.22429)
        currency: quote.currency,
        lines: tramo.scaledLines.length > 0 ? tramo.scaledLines : undefined,
        pdfUrl: 'PENDING_PDF',
        qrData: 'PENDING_QR',
        registerId: null,
      });
    });

    // SCRUM-814 · la carrera perdida no es un error del profesional: es el mismo «ya no queda
    // tramo» de arriba visto un instante después. Mismo código y mismo texto ya firmado — no se
    // redacta ninguna frase nueva.
    if (!invoice) return res.status(409).json(motivoSinTramo(plan, 'nothing_pending'));

    // Enviar el enlace de cobro (payment_request / ventana-first A5.5)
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
    //
    // El merchant no viene en la consulta de este camino: se piden los dos campos que
    // decide el portón, y nada más.
    // SCRUM-205 · punto único de sellado: después del commit y ANTES de pedir el documento.
    // Este camino NO sellaba por su cuenta — se apoyaba en el sellado PEREZOSO de
    // `ensureInvoicePdf`, que es justo lo que este ticket quita. Sin esta línea la factura se
    // queda `pendiente_de_sellado` y la petición de cobro sale sin PDF.
    //
    // Si el merchant no se pudiera leer, NO se sella y NO se inventa nada: la factura sigue
    // pendiente. Eso no queda mudo — el siguiente paso pide el PDF y ahí salta
    // `invoice_pendiente_de_sellado`. El fallo se ve; lo que no puede pasar es sellar a ciegas.
    const merchantFiscal = await prisma.merchant.findUnique({
      where: { id: quote.merchantId },
      select: { country: true, taxId: true },
    });
              // No sale ningún documento de aquí: lo impide el portón de SCRUM-206.
    // ⚠️ El sellado pasa a `sellarTrasEmision` (SCRUM-205, punto unico). El arreglo de
    // SCRUM-206b no se pierde: este camino SIGUE sellando, solo que por la puerta comun,
    // que ademas registra el fallo por dentro. La llamada suelta a applyVeriFactu se va.
    if (merchantFiscal) await sellarTrasEmision(invoice, merchantFiscal, prisma);

    const sent = await sendInvoicePaymentRequest(invoice.id).catch((e) => {
      console.error('[jobs] collect-rest send:', e?.message || e);
      return { ok: false as const, reason: 'whatsapp_send_failed' as const };
    });

    // SCRUM-126: la factura SÍ se creó (ok:true siempre) — el envío es un efecto
    // secundario con su propio resultado, en un subobjeto con el mismo vocabulario que
    // el resto de los 9 endpoints (antes era un string 'sent'/'failed' sin explicar por
    // qué había fallado si fallaba).
    const waReason: SendFailureReason =
      sent.reason && sent.reason in SEND_FAILURE_MESSAGES ? (sent.reason as SendFailureReason) : 'whatsapp_send_failed';
    return res.json({
      ok: true,
      invoiceId: invoice.id,
      number: invoice.number,
      amount: Number(invoice.total),
      currency: invoice.currency,
      whatsapp: sent.ok
        ? { sent: true }
        : { sent: false, error: waReason, message: SEND_FAILURE_MESSAGES[waReason] },
    });
  } catch (err: any) {
    // SCRUM-1986m · el mismo código que `/:id/facturar`. Sin `message`: cada pantalla pone su frase de siempre.
    if (sonPlazosCambiados(err)) return res.status(409).json({ error: 'trabajo_cambiado' });
    console.error('[POST /admin/jobs/:id/collect-rest]', err?.message || err);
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

// POST /admin/jobs/:id/consolidar-albaranes — SCRUM-17 (FISCAL-2): factura recapitulativa con
// ROTURA por mes natural (art. 13 RD 1619/2012). Selección de albaranes firmados + VALORADO +
// no facturados de ESTE Job → N facturas (una por mes). ZONA DE DINERO: admin only + gate por
// getEmissionMode (sin variante justificante) + transacción atómica con guard anti-doble-consolidación.
// NADA se activa a merchants reales (latente tras INVOICING_ES_ENABLED; regla 24).
// Rol: emitir factura es acción de dinero → solo admin/propietario, nunca el técnico (S1).
// SCRUM-55: era `if (req.userRole === 'tecnico')` inline — DENYLIST, y por tanto
// fail-OPEN: cualquier rol futuro que no fuera 'tecnico' habría pasado. requireRole
// es allowlist (exige === 'admin') y además la red fail-closed puede verlo.
router.post('/:id/consolidar-albaranes', requireRole('admin'), async (req, res) => {
  try {
    const id = Number(req.params.id);
    if (!cabeEnColumnaInt(id)) return res.status(400).json({ error: 'invalid_id' });
    const job = await prisma.job.findFirst({ where: { id, merchantId: req.merchantId } });
    if (!job) return res.status(404).json({ error: 'not_found' });

    // Gate de modo: la recapitulativa es documento FISCAL puro — NO hay variante justificante J-.
    const merchant = await prisma.merchant.findUnique({
      where: { id: req.merchantId },
      // getEmissionMode necesita id/email/country/flags (Parte P); defaultCurrency para la
      // factura; taxId para el sellado VeriFactu de SCRUM-173 (entra en la huella).
      // SCRUM-1594: `llevaLibrosPorSii` lo exige `MerchantLike` cuando entre SCRUM-1585.
      select: { id: true, email: true, country: true, flags: true, defaultCurrency: true, taxId: true, llevaLibrosPorSii: true },
    });
    if (!merchant) return res.status(404).json({ error: 'not_found' });
    if (getEmissionMode(merchant) === 'receipt') {
      return res.status(409).json({ error: 'consolidacion_no_disponible', message: 'La factura recapitulativa no está disponible en este modo.' });
    }

    // Selección del body, SCOPEADA a este Job (V1: 1 Job = 1 cliente; regla 2 tenancy).
    const rawIds: any[] = Array.isArray(req.body?.albaranIds) ? req.body.albaranIds : [];
    const ids: number[] = Array.from(new Set<number>(rawIds.map((x) => Number(x)).filter((n) => cabeEnColumnaInt(n))));
    if (ids.length === 0) return res.status(400).json({ error: 'seleccion_vacia', message: 'Selecciona al menos un parte de trabajo firmado.' });

    const albaranes = await prisma.albaran.findMany({ where: { id: { in: ids }, merchantId: req.merchantId, jobId: id } });
    if (albaranes.length !== ids.length) {
      return res.status(404).json({ error: 'albaran_no_encontrado', message: 'Alguno de los partes seleccionados no existe en este Trabajo.' });
    }

    // SCRUM-170: quién tiene ya líneas facturadas por la vía PARCIAL. Sin esta consulta, un
    // albarán a medias (que NO lleva `invoiceId`) entraría entero en la recapitulativa y se
    // cobraría dos veces lo ya facturado.
    const conParcial = new Set(
      (await prisma.albaranLineaFacturada.findMany({
        where: { merchantId: req.merchantId, albaranId: { in: ids } },
        select: { albaranId: true },
        distinct: ['albaranId'],
      })).map((r) => r.albaranId),
    );

    // SCRUM-1986 · los albaranes cuyo PARTE ya se facturó tampoco entran, como en `/admin/albaranes/consolidar`.
    const partesFacturados = await partesYaFacturados(prisma, { merchantId: req.merchantId!, parteIds: albaranes.map((a) => a.parteId) });

    // Forma que consume el dominio puro (customerId del Job — 1 Job = 1 cliente).
    const consolidables = albaranes.map((a) => ({
      id: a.id, numero: a.numero, fecha: a.fecha, estado: a.estado,
      modoValoracion: a.modoValoracion, invoiceId: a.invoiceId, customerId: job.customerId,
      facturadoParcial: conParcial.has(a.id),
      parteFacturado: a.parteId != null && partesFacturados.has(a.parteId),
    }));
    const val = validarConsolidacion(consolidables, { tipoOperacion: job.tipoOperacion, customerId: job.customerId });
    if (!val.ok) {
      const status = (val.error === 'albaran_ya_facturado' || val.error === 'albaran_facturado_parcial' || val.error === 'consolidacion_no_aplica') ? 409 : 400;
      return res.status(status).json({ error: val.error, message: val.message });
    }

    const grupos = groupByRotura(consolidables);

    // SCRUM-171a: la emisión vive en `recapitulativa.service` y la comparten esta vía (ámbito
    // Job) y la de ámbito CLIENTE. Antes estaba escrita aquí dentro; copiarla para la segunda
    // vía habría dejado dos sitios que numeran, agrupan y sellan «casi igual», y el día que uno
    // se arregle el otro se queda con el fallo. La rotura del art. 13, la transacción única, el
    // guard anti-doble y el sellado fuera del commit son los mismos, byte a byte.
    const { facturas: created, sinSellar } = await emitirRecapitulativas(prisma, {
      merchantId: req.merchantId!,
      customerId: job.customerId,
      currency: merchant.defaultCurrency || 'EUR',
      taxId: merchant.taxId,
      actor: actorDeRequest(req),
      grupos: grupos.map((g) => ({
        mesLabel: g.mesLabel,
        albaranes: g.albaranes.map((a) => {
          const full = albaranes.find((x) => x.id === a.id)!;
          return { id: a.id, numero: a.numero, fecha: a.fecha, lineas: full.lineas };
        }),
      })),
    });

      // SCRUM-206 · antes esto respondía `ok: true` con `sinSellar` DENTRO. Un llamador que
      // mira `ok` —o el status 201— veía éxito, y el fallo era un campo que podía ignorar sin
      // enterarse: eso también es fail-open, solo que en la respuesta en vez de en el PDF. El
      // front, medido, no leía `sinSellar` en ningún sitio.
      //
      // El portón es por DOCUMENTO, no por tanda: las que se sellaron bien siguen su curso y no
      // se deshace nada (regla 29). Lo que cambia es que el fallo llega como fallo — 409, que
      // `apiRequest` convierte en excepción con `message` humano y `err.code`.
    if (sinSellar.length) {
      return res.status(409).json({
        ok: false, error: 'sellado_incompleto', message: 'Se emitieron las facturas, pero falló el registro VeriFactu de alguna. Revísalo antes de entregarlas.',
        facturas: created, sinSellar,
      });
    }

    return res.status(201).json({ ok: true, facturas: created });
  } catch (err: any) {
    if (err?.message === 'consolidacion_concurrente') {
      return res.status(409).json({ error: 'consolidacion_concurrente', message: 'Alguno de los partes se facturó a la vez desde otra sesión. Vuelve a intentarlo.' });
    }
    if (err?.message === 'consolidacion_no_disponible') {
      return res.status(409).json({ error: 'consolidacion_no_disponible', message: 'La factura recapitulativa no está disponible en este modo.' });
    }
    if (esCerrojoSaturado(err)) return res.status(ESTADO_CERROJO_SATURADO).json(cuerpoCerrojoSaturado());
    console.error('[POST /admin/jobs/:id/consolidar-albaranes]', err?.message || err);
    return res.status(500).json({ error: 'internal_error' });
  }
});

export default router;
