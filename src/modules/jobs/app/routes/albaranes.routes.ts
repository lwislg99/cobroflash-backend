// src/modules/jobs/app/routes/albaranes.routes.ts — SCRUM-14 (ALBARAN-1)
// Acciones sobre un albarán existente (el create vive en POST /admin/jobs/:id/albaranes).
// El ALBARÁN sigue siendo documento NO FISCAL (regla 24): ni se sella ni sustituye a nada.
// ⚠️ SCRUM-170 CAMBIÓ EL LÍMITE DE ESTE FICHERO, a propósito: `facturar-parcial` (al final) SÍ
// emite factura y sella VeriFactu. Está aquí porque el recurso sobre el que se actúa es UN
// albarán —igual que firmar o enviar— y partirlo en otro router obligaría a duplicar tenancy y
// precondiciones. Todo lo demás de aquí sigue sin tocar facturación.
// Tenancy SIEMPRE findFirst { id, merchantId } → 404 (regla 2). Editable hasta 'firmado'
// (409 albaran_locked).
import { cabeEnColumnaInt } from '../../../../core/validation/enteroDeColumna'; // SCRUM-1379
import { zonaDelMerchant, diaExiste } from '../../../../core/zonaDelMerchant'; // SCRUM-643 · SCRUM-749
import { Router } from 'express';
import path from 'path'; // SCRUM-822 · `root` de `res.sendFile`
import { finished } from 'node:stream'; // SCRUM-1762ap
import { firmaAdmisible } from '../../../../core/imagenes/imagenLegible'; // SCRUM-2196
import { prisma } from '../../../../core/db/prisma';
import { recordAudit, actorDeRequest, requestIp } from '../../../system/audit.service'; // SCRUM-207
import { requireActivePlan } from '../../../../core/http/authMiddleware'; // SCRUM-47 (S1: enviar WA ✅ técnico, sin requireRole)
import { sendAlbaranFirmadoWhatsApp, sendAlbaranParaFirmarWhatsApp, type AlbaranFirmadoSendResult } from '../../domain/albaranWhatsApp.service'; // SCRUM-47/49
import { leerEntregaParaFirmar } from '../../domain/entregaParaFirmar'; // SCRUM-49b
import { leerCopiaFirmada } from '../../domain/copiaFirmada'; // SCRUM-1762bu
import { sendSuccessBody, sendFailureBody, type SendFailureReason } from '../../../../lib/sendOutcome'; // SCRUM-126
import {
  ALBARAN_MODOS_VALORACION,
  buildFirmaEvidencia,
  canTransitionAlbaran,
  ensureAlbaranPdf,
  serializeAlbaran,
  validarLineas,

  contarLineasDePresupuesto, // SCRUM-367
  type AlbaranModoValoracion,
} from '../../domain/albaran.service';
import { soltarPdfDeUnSoloUso } from '../../infra/albaranFirmadoGuardado'; // SCRUM-1762aq
import { allocateAlbaranNumber, AlbaranSerieSinAnioError } from '../../domain/albaranNumber.service'; // SCRUM-302: dentro de la tx
import { siguienteNumeroDeAlbaran } from '../../domain/albaranSerie'; // SCRUM-1184: vista previa del número
import { datosDuplicado } from '../../domain/albaranDuplicado'; // SCRUM-302: qué viaja al duplicado
import { ALBARAN_FACTURADO_EN_LA_TX, partesYaFacturados, PARTE_FACTURADO_EN_LA_TX } from '../../domain/albaranDesdeParte'; // SCRUM-1986: el albarán mira si su parte ya se facturó
// SCRUM-300 (C5): microcopy y normalización del firmante, en su fuente única.
import { ERROR_ALBARAN_CAMBIADO, exigirNombreFirmante, normalizarLugarEntrega, resolverCalidadFirmante } from '../../domain/albaranFirmante';
// SCRUM-361 (H6 · fase 2): dos editores a la vez dejaban de existir el uno para el otro.
import { ERROR_ALBARAN_CAMBIADO_AL_EDITAR, puedeEditarEstaVersion } from '../../domain/albaranEdicion';
import { seesOnlyOwnJobs, seesAllJobs, adminOnlyAlbaranField } from '../../../../core/http/roleCapabilities'; // SCRUM-467 / SCRUM-1712
// SCRUM-1707 (c.21547 Q2) · cada respuesta JSON del albarán pasa por aquí: el operario, sin precios.
// El PDF (`/:id/pdf`) también, desde SCRUM-1744: `pdfDelAlbaranSinPrecios` (antes, fuera por c.21556 ②).
import { albaranParaElRol, filaDeAlbaranParaElRol, grupoPendienteParaElRol, pdfDelAlbaranSinPrecios } from '../../domain/albaranParaElRol';
import { esSuyoElTrabajo, SELECT_DUENOS } from '../../domain/accesoAlTrabajo'; // SCRUM-849
import { quienPideDe } from '../../../../core/documentos/accesoALaFactura'; // SCRUM-1555
import { wherePresupuestosVisibles } from '../../../../core/documentos/accesoAlPresupuesto'; // SCRUM-1555
import { fotoYaSubida } from '../../domain/fotoDuplicada'; // SCRUM-382: la misma foto no se guarda dos veces
import { canalDeWhatsApp } from '../../../../core/contacto/canalDeWhatsApp'; // SCRUM-1302 (F)
import { getPendientesFacturar } from '../../domain/pendientesFacturar.service'; // SCRUM-69
// SCRUM-606 (ALB-01): el buscador de «Nuevo albarán». La búsqueda se REUTILIZA (no se reescribe)
// y la regla de qué presupuesto puede ser origen vive en su módulo puro, con su porqué medido.
import { listQuotesAdmin, TOPE_LISTADO_QUOTES } from '../../../system/quoteAdmin';
import { filasParaElegirPresupuesto } from '../../domain/presupuestosParaAlbaran';
// SCRUM-301 (C1): el listado global. Dominio puro + lector inyectable (la tenencia se ejercita).
import { listarAlbaranesDelMerchant, type LectorListado } from '../../domain/albaranesListado';
import {
  agruparPorMes,
  seleccionarConsolidablesDeCliente,
  type AlbaranCandidato,
} from '../../domain/consolidacionCliente.service'; // SCRUM-70
import { calcAlbaranTotales, mesNaturalLabel, type AlbaranLinea } from '../../domain/albaran.service'; // SCRUM-70
// SCRUM-170 (FACT-2c): facturación PARCIAL por cantidad servida. El estado de cobro se DERIVA
// del libro de líneas facturadas — nunca es un flag (regla 27 y la lección de DELSOL, SCRUM-17).
import { requireRole } from '../../../../core/http/authMiddleware';
import {
  estadoCobroAlbaran,
  facturadoPorLinea,
  pendientePorLinea,
  validarPeticionParcial,
} from '../../domain/albaranFacturacion';
import { emitInvoice } from '../../../invoicing/domain/invoicing.service'; import { formasDePagoACongelar } from '../../../invoicing/domain/formasDePagoACongelar'; // SCRUM-1805
import { lineasParaFacturar, tieneDescuentoGlobal } from '../../../invoicing/domain/invoiceLines.service'; // SCRUM-887
import { congelarCliente, clienteDelDocumento } from '../../../invoicing/domain/clienteCongelado'; // SCRUM-729 · SCRUM-1650b (lector de GET /:id)
import { congelarEmisorDesdeFicha } from '../../../invoicing/domain/emisorCongelado'; // SCRUM-665
import { datosDeAlbaranEmitido } from '../../domain/albaranEmision'; // SCRUM-841
import { applyVeriFactu } from '../../../invoicing/domain/verifactu.service';
import { isReceiptNumber } from '../../../invoicing/domain/invoiceNumber.service';
import { getEmissionMode } from '../../../invoicing/domain/emission.service';
import { calcVatBreakdown } from '../../../invoicing/domain/vat.service';
import { emitirRecapitulativas } from '../../domain/recapitulativa.service'; // SCRUM-171a: emisión compartida con la vía de Job
import { sellarTrasEmision, SELLADO_HECHO } from '../../../invoicing/domain/selladoEstado'; // SCRUM-205
import { exigirLineasFacturables, esErrorSinLineas, ERROR_SIN_LINEAS, COPY_ADMIN_SIN_LINEAS } from '../../../invoicing/domain/lineasFacturables'; // SCRUM-246
import { esErrorGastoYaFacturado, ERROR_GASTO_YA_FACTURADO } from '../../../expenses/domain/gastosYaFacturados'; // SCRUM-2018
import { exigirTiposDeIvaEmitibles } from '../../../../core/validation/tiposIvaEmitibles'; // SCRUM-771
// SCRUM-290 (A0.4): el CRITERIO de qué se factura y a qué precio vive en funciones puras, no aquí.
import {
  casarLineas, motivosParaNoEmitir, lineasParaFactura,
  yaFacturadoPorLineaDePresupuesto, lineasParaAdicional,
} from '../../domain/albaranAFactura';
// SCRUM-195: el número del adicional se reserva DENTRO de su transacción, igual que el del alta.
import { allocateQuoteNumber } from '../../../quotes/domain/quoteNumber.service';
import { numeroVisibleDelPresupuesto } from '../../../quotes/domain/revision'; // SCRUM-1444c
// SCRUM-728 · la sección crítica de la serie saturada: se traduce a un aviso legible en vez
// de un `internal_error`. NO sube el timeout ni toca el cerrojo.
import { esCerrojoSaturado, cuerpoCerrojoSaturado, ESTADO_CERROJO_SATURADO } from '../../../invoicing/domain/cerrojoSaturado';
import { sePuedeCambiarOcultarPrecios } from '../../domain/albaranPrecios'; // SCRUM-607 (ALB-02)
import { veredictoAlbaranSinPresupuesto } from '../../domain/albaranSinPresupuesto'; // SCRUM-684

const router = Router();

/** El 409 de quien se cruza con otra factura del mismo albarán. */
const CONSOLIDACION_CONCURRENTE = { error: 'consolidacion_concurrente', message: 'Alguno de los partes se facturó a la vez desde otra sesión. Vuelve a intentarlo.' };

/**
 * SCRUM-301 · el lector de verdad del listado. Cada consulta recibe el `merchantId` y lo pone en
 * su `where`: si alguna lo perdiera, el listado enseñaría el nombre del cliente de otro merchant.
 * Vive aquí —y no en el dominio— para que `albaranesListado.ts` siga sin tocar Prisma y su tenencia
 * se pueda ejercitar con una tienda falsa en la suite, sin base de datos.
 */
/**
 * SCRUM-467 · LOS TRABAJOS QUE UN TÉCNICO PUEDE VER: los que creó **y** los que le asignaron.
 *
 * Los dos ejes, porque el schema los declara distintos: `operarioId` es AUTORÍA (congelada al
 * aceptar, SCRUM-52) y `assignedUserId` es QUIEN EJECUTA (SCRUM-10). No se unifican.
 */
async function jobIdsVisiblesPara(merchantId: number, teamMemberId: number | null): Promise<number[]> {
  const jobs = await prisma.job.findMany({
    // SCRUM-650 (T1) paso B · los TRES ejes, de la MISMA fuente que el listado de trabajos. Si esta
    // ruta se quedara con dos, un tecnico asignado por la tabla veria su trabajo y NO sus albaranes.
    where: {
      merchantId,
      OR: [
        { operarioId: teamMemberId },
        { assignedUserId: teamMemberId },
        // SCRUM-650 (T1) paso B · el tercer eje, tambien aqui: si esta ruta se quedara con dos, un
        // tecnico asignado por la tabla veria su trabajo y NO sus albaranes.
        { assignees: { some: { teamMemberId: teamMemberId as number } } },
      ],
    },
    select: { id: true },
  });
  return jobs.map((j) => j.id);
}

/** El mismo lector, pero acotado a esos Trabajos — el filtro va EN LA QUERY. */
const lectorAcotado = (jobIds: number[]): LectorListado => ({
  ...lectorPrismaListado,
  albaranes: ({ merchantId }) => prisma.albaran.findMany({
    where: { merchantId, jobId: { in: jobIds } },
    orderBy: { createdAt: 'desc' },
    select: {
      id: true, merchantId: true, jobId: true, numero: true, fecha: true,
      createdAt: true, estado: true, lineas: true, invoiceId: true,
      modoValoracion: true, customerName: true, customerLegalName: true, // SCRUM-1650 · cliente congelado al emitir
    },
  }),
});

const lectorPrismaListado: LectorListado = {
  albaranes: ({ merchantId }) => prisma.albaran.findMany({
    where: { merchantId },
    orderBy: { createdAt: 'desc' },
    select: {
      id: true, merchantId: true, jobId: true, numero: true, fecha: true,
      createdAt: true, estado: true, lineas: true, invoiceId: true,
      modoValoracion: true, customerName: true, customerLegalName: true, // SCRUM-1650 · cliente congelado al emitir
    },
  }),
  jobs: ({ merchantId, ids }) => prisma.job.findMany({
    where: { merchantId, id: { in: ids } },
    select: { id: true, titulo: true, customerId: true, quoteId: true },
  }),
  customers: ({ merchantId, ids }) => prisma.customer.findMany({
    where: { merchantId, id: { in: ids } },
    select: { id: true, name: true, legalName: true },
  }),
  libro: ({ merchantId, albaranIds }) => prisma.albaranLineaFacturada.findMany({
    where: { merchantId, albaranId: { in: albaranIds } },
    select: { albaranId: true, lineaIndex: true, cantidad: true, invoiceId: true },
  }),
};

/**
 * GET /admin/albaranes — SCRUM-301 (C1): el LISTADO GLOBAL del merchant.
 *
 * No existía: los albaranes solo se veían dentro de cada Trabajo, así que «¿qué tengo sin firmar?»
 * —la pregunta del lunes— obligaba a entrar obra por obra.
 *
 * 🔴 NO CAPTURA los errores del lector para devolver una lista vacía. Si la lectura falla, esto
 * responde 500 y la pantalla pinta un error: un contador de «sin firmar» a 0 porque la consulta se
 * rompió manda al profesional a casa tranquilo con tres albaranes sin firmar. Cero de «no hay» y
 * cero de «no supe mirar» son idénticos en pantalla y opuestos en significado.
 *
 * La lógica (ejes, contadores, derivado de cobro) vive en `albaranesListado.ts` con su lector
 * inyectable: así la tenencia se prueba EJERCITANDO el camino con dos merchants, y no fiándose de
 * que el fichero mencione `merchantId` (SCRUM-348).
 *
 * 🔴 ERA ADMIN-ONLY, Y SCRUM-467 LO RE-DECLARA — no lo abre sin más.
 *
 * SCRUM-301 lo cerró con este motivo, que sigue siendo bueno: los albaranes cuelgan de Trabajos,
 * así que un listado GLOBAL le enseñaría al técnico de qué obras AJENAS hay partes, de qué clientes
 * y con qué fechas. Aquel ticket dejó escrito que abrirlo era **decisión de producto** y que el
 * mecanismo ya existía. **Esa decisión se tomó (SCRUM-467) y llegó con un motivo de campo:** al
 * técnico se le precargan los albaranes en el móvil y **no tenía ninguna pantalla desde la que
 * abrirlos**.
 *
 * Lo que se abre es **el listado FILTRADO A LOS SUYOS**, nunca el global: el `where` lleva sus
 * `jobId` — filtro EN LA QUERY, jamás ocultando en el front datos ya enviados. Un admin sigue
 * viendo todo, y ése es el control negativo que decide si este cambio vale.
 *
 * ⚠️ Y la declaración NO se borra: se MUEVE. `GET /admin/albaranes` pasa de `ADMIN_ONLY_ROUTES` a
 * `TECNICO_ALLOWED` con su motivo, y el montaje conserva su muestra de 403 con
 * `POST /admin/albaranes/consolidar`. Quitar la entrada habría perdido justo la comprobación que
 * impedía que esta ruta se abriera sola.
 */
router.get('/', async (req, res) => {
  try {
    const soloLosSuyos = seesOnlyOwnJobs(req.userRole);
    const lector = soloLosSuyos
      ? lectorAcotado(await jobIdsVisiblesPara(req.merchantId!, req.teamMemberId ?? null))
      : lectorPrismaListado;
    const listado = await listarAlbaranesDelMerchant(req.merchantId!, lector);
    // SCRUM-1707 · el `total` de cada fila es la suma de los precios: al operario, `null`.
    return res.json({ ...listado, filas: listado.filas.map((f) => filaDeAlbaranParaElRol(f, req.userRole)) });
  } catch (err: any) {
    console.error('[GET /admin/albaranes]', err?.message || err);
    return res.status(500).json({ error: 'internal_error' });
  }
});

// GET /admin/albaranes/pendientes-facturar — SCRUM-69 (FACT-1): bandeja "pendientes de
// facturar" agrupada por cliente y mes natural, con semáforo de plazo legal (art. 13 RD
// 1619/2012). Solo lectura, mismo nivel de acceso que ver facturas (TECNICO_ALLOWED).
// Colección (no :id) — registrada antes de las rutas de un albarán suelto a propósito,
// aunque hoy no colisiona con ninguna (no hay GET '/:id' de un solo segmento en este router).
// SCRUM-1346 (P1, c.20745 «Sí, solo los suyos»): al Técnico, sólo lo de SUS Trabajos, con el
// MISMO eje que `GET /admin/albaranes` (`jobIdsVisiblesPara`), en la query. `null` = admin, todo.
router.get('/pendientes-facturar', async (req, res) => {
  try {
    const visibles = seesOnlyOwnJobs(req.userRole)
      ? await jobIdsVisiblesPara(req.merchantId!, req.teamMemberId ?? null)
      : null;
    const clientes = await getPendientesFacturar(req.merchantId!, prisma, visibles);
    // SCRUM-1707 · el `importePotencial` de cada grupo es la suma de los precios: al operario, `null`.
    res.json({
      clientes: clientes.map((c) => ({ ...c, grupos: c.grupos.map((g) => grupoPendienteParaElRol(g, req.userRole)) })),
    });
  } catch (err: any) {
    console.error('[GET /admin/albaranes/pendientes-facturar]', err?.message || err);
    res.status(500).json({ error: 'internal_error' });
  }
});

// GET /admin/albaranes/serie — SCRUM-1184 · el SIGUIENTE número de la serie, para enseñarlo en
// «Nuevo albarán» («Siguiente número: AB260005.», firmado en SCRUM-1184 c.17342). SOLO LECTURA:
// no reserva ni avanza el contador. Por merchant, sin parámetros; admin y técnico, igual que el alta
// (`POST /admin/jobs/:id/albaranes`). Colección, así que va ANTES de `GET /:id`.
// Los HUECOS de la serie no se sirven a propósito: con bases sin renumerar salen falsos (c.17342).
router.get('/serie', async (req, res) => {
  try {
    const siguiente = await siguienteNumeroDeAlbaran(prisma as any, req.merchantId!);
    if (!siguiente) return res.status(404).json({ error: 'not_found' });
    return res.json({ siguiente });
  } catch (err: any) {
    // El contador se movió sin fijar el año: enseñar un número aquí sería confirmar el reinicio
    // silencioso. Sin `message`: la pantalla no pinta nada (falla cerrado).
    if (err instanceof AlbaranSerieSinAnioError) return res.status(409).json({ error: 'serie_sin_anio' });
    console.error('[GET /admin/albaranes/serie]', err?.message || err);
    return res.status(500).json({ error: 'internal_error' });
  }
});

/**
 * GET /admin/albaranes/presupuestos?q= — SCRUM-606 (ALB-01) · EL BUSCADOR DE «NUEVO ALBARÁN».
 *
 * SOLO LECTURA. Este ticket **no añade ninguna puerta de alta**: el albarán se sigue creando por
 * `POST /admin/jobs/:id/albaranes`, que es la única que existe y la que ya trae el guard de
 * SCRUM-257/684, la validación de líneas de SCRUM-367, el interruptor de ALB-02 y el texto de
 * cabecera de DOC-03. Lo que faltaba no era una segunda alta: era saber A QUÉ TRABAJO ir.
 *
 * Qué devuelve: los presupuestos que casan con la búsqueda, cada uno con el Trabajo del que
 * colgaría su albarán (`jobId`) o el MOTIVO por el que no puede colgar de ninguno. La regla y su
 * porqué —medidos, no elegidos aquí— viven en `presupuestosParaAlbaran.ts`.
 *
 * ⚠️ LA BÚSQUEDA NO SE REESCRIBE: se llama a `listQuotesAdmin`, la misma de `GET /admin/quotes`.
 * Un segundo buscador de presupuestos habría divergido del primero en cuanto alguien tocara uno
 * —dos criterios de «buscar por cliente» es exactamente el defecto que este proyecto ya se ha
 * comido varias veces—. Y no abre superficie: `GET /admin/quotes` es `TECNICO_ALLOWED` y devuelve
 * esa misma lista entera a cualquier rol que llegue a ella, así que aquí no se enseña ni un
 * presupuesto que el llamante no pudiera pedir por su cuenta.
 *
 * 🔴 `truncado` NO ES UN ADORNO. `listQuotesAdmin` corta en `TOPE_LISTADO_QUOTES`, así que una
 * lista SIN elegibles puede significar dos cosas opuestas: «ninguno de tus presupuestos tiene
 * Trabajo» o «los que lo tienen están más abajo del corte». Sin este campo, el profesional lee un
 * cero que no es un cero — que es el fallo que esta casa persigue por escrito.
 *
 * Registrada ANTES de `GET /:id` a propósito: ese handler acepta un solo segmento y haría
 * `Number('presupuestos')` → `400 invalid_id`. El orden en Express es la única defensa.
 */
router.get('/presupuestos', async (req, res) => {
  try {
    const q = req.query.q !== undefined ? String(req.query.q) : undefined;
    // SCRUM-1555 · con el recorte de quien pregunta, como la lista de Presupuestos (SCRUM-1403).
    const recorte = await wherePresupuestosVisibles(quienPideDe(req));
    const candidatos = await listQuotesAdmin(req.merchantId!, q, undefined, null, null, undefined, recorte);

    // Los Trabajos que tienen por ORIGEN a alguno de estos presupuestos. Una sola consulta para
    // toda la lista (patrón de SCRUM-58), no una por fila.
    const ids = candidatos.map((c) => c.id);
    const trabajos = ids.length
      ? await prisma.job.findMany({
          // regla 2: la lectura filtra por merchant aunque los ids ya vengan de una lista suya.
          where: { merchantId: req.merchantId!, quoteId: { in: ids } },
          select: { id: true, quoteId: true },
        })
      : [];

    // SCRUM-467: un técnico solo puede aterrizar en SUS Trabajos. `null` = admin, ve todos.
    const visibles = seesOnlyOwnJobs(req.userRole)
      ? await jobIdsVisiblesPara(req.merchantId!, req.teamMemberId ?? null)
      : null;

    return res.json({
      presupuestos: filasParaElegirPresupuesto(candidatos, trabajos, visibles),
      // «Puede haber más», no «hay más»: venir justo con el tope es indistinguible de venir con
      // el tope de una lista mayor, y afirmar la segunda sería inventarse un dato que no se tiene.
      truncado: candidatos.length >= TOPE_LISTADO_QUOTES,
    });
  } catch (err: any) {
    console.error('[GET /admin/albaranes/presupuestos]', err?.message || err);
    return res.status(500).json({ error: 'internal_error' });
  }
});

/**
 * GET /admin/albaranes/consolidables — SCRUM-70 (FACT-2).
 *
 * VISTA PREVIA de lo que entraría en la recapitulativa de UN cliente, a ámbito CLIENTE + MES
 * NATURAL (cruzando Trabajos), con los filtros de rango de fechas y de números.
 *
 * SOLO LECTURA, y es deliberado: el propio ticket lo pide («el usuario debe SIEMPRE ver y
 * confirmar qué se va a agrupar antes de emitir», queja documentada de usuarios de Odoo con
 * agrupaciones automáticas no controladas). A ámbito de cliente eso pasa de recomendable a
 * imprescindible: la selección ya no la hace él parte a parte, la hace el sistema.
 *
 * ⚠️ NO EMITE. La emisión de la recapitulativa está en manos de SCRUM-173 (agujero de
 * VeriFactu: `consolidar-albaranes` crea facturas sin `applyVeriFactu`) y se cablea a este
 * ámbito cuando ese ticket cierre. Ver el comentario de SCRUM-70 para el porqué del orden.
 *
 * Filtros: ?customerId= (obligatorio) · ?desde= ?hasta= (ruta 1) · ?numeroDesde= ?numeroHasta=
 * (ruta 2) · ?mes=YYYY-MM.
 */
router.get('/consolidables', async (req, res) => {
  try {
    const customerId = Number(req.query.customerId);
    if (!cabeEnColumnaInt(customerId)) {
      return res.status(400).json({ error: 'customer_requerido', message: 'Indica el cliente.' });
    }

    // ── 🔴 SCRUM-749 · UN DÍA QUE NO EXISTE SE CONTESTA, NO SE NORMALIZA ────────────────────
    //
    // `hasta=2026-02-31` cortaba el **3 de marzo** —`Date.UTC` normaliza en silencio— y metía un
    // parte de marzo en una factura que el profesional acotó a febrero. La primitiva ya lo
    // RECHAZA (`dia_inexistente`), pero sin esta puerta el rechazo llegaba aquí como
    // `500 internal_error`: «se ha roto el servidor» sobre un dato que sólo estaba mal escrito.
    //
    // El predicado se DERIVA de la propia primitiva (`diaExiste`): aquí no hay una segunda tabla
    // de meses que pueda quedarse atrás.
    if (typeof req.query.hasta === 'string' && req.query.hasta !== '' && !diaExiste(req.query.hasta)) {
      return res.status(400).json({
        error: 'dia_inexistente',
        message: 'La fecha «hasta» no existe en el calendario. Revísala.',
      });
    }
    // `desde`, con su propio texto FIRMADO. Se escribe entero y no se compone con el de arriba:
    // la microcopy se firma tal cual (regla 30), y una plantilla que sustituye el nombre del campo
    // convertiría dos textos aprobados en uno inventado en tiempo de ejecución.
    if (typeof req.query.desde === 'string' && req.query.desde !== '' && !diaExiste(req.query.desde)) {
      return res.status(400).json({
        error: 'dia_inexistente',
        message: 'La fecha «desde» no existe en el calendario. Revísala.',
      });
    }
    // Tenancy (regla 2): el cliente tiene que ser de este merchant o no existe.
    const customer = await prisma.customer.findFirst({
      where: { id: customerId, merchantId: req.merchantId! },
      select: { id: true, name: true },
    });
    if (!customer) return res.status(404).json({ error: 'not_found' });

    // `Albaran.jobId` es un Int plano (sin relación Prisma declarada), igual que en la bandeja
    // de SCRUM-69: los Trabajos del cliente primero, sus albaranes después.
    // SCRUM-1346 (P1, c.20745): al Técnico, sólo SUS Trabajos de ese cliente, con el MISMO eje que
    // `GET /admin/albaranes`. `undefined` = admin: Prisma no filtra y ve todos.
    const visibles = seesOnlyOwnJobs(req.userRole)
      ? await jobIdsVisiblesPara(req.merchantId!, req.teamMemberId ?? null)
      : null;
    const jobs = await prisma.job.findMany({
      where: { merchantId: req.merchantId!, customerId, id: visibles ? { in: visibles } : undefined },
      select: { id: true, tipoOperacion: true },
    });
    if (!jobs.length) return res.json({ customer, grupos: [], descartados: [] });

    const jobById = new Map(jobs.map((j) => [j.id, j]));
    const albaranes = await prisma.albaran.findMany({
      where: { merchantId: req.merchantId!, jobId: { in: [...jobById.keys()] } },
      select: {
        id: true, numero: true, fecha: true, estado: true, modoValoracion: true,
        invoiceId: true, lineas: true, jobId: true, parteId: true, // SCRUM-1986
      },
      orderBy: { fecha: 'asc' },
    });
    // SCRUM-1986 · la vista previa descarta lo mismo que `consolidar`: si no, ofrecería un albarán que
    // luego da 409 al emitir.
    const partesFacturados = await partesYaFacturados(prisma, { merchantId: req.merchantId!, parteIds: albaranes.map((a) => a.parteId) });
    // SCRUM-1988 · y el albarán a medias (SCRUM-170, sin `invoiceId`): la MISMA consulta que
    // `consolidar`. Sin ella, la vista previa lo ofrecía entero y al emitir daba 409 `facturado_parcial`
    // (medido en banco, 8-dic-2026).
    const conParcial = new Set(
      (await prisma.albaranLineaFacturada.findMany({
        where: { merchantId: req.merchantId!, albaranId: { in: albaranes.map((a) => a.id) } },
        select: { albaranId: true },
        distinct: ['albaranId'],
      })).map((r) => r.albaranId),
    );

    const candidatos: AlbaranCandidato[] = albaranes.map((a) => ({
      id: a.id, numero: a.numero, fecha: a.fecha, estado: a.estado,
      modoValoracion: a.modoValoracion, invoiceId: a.invoiceId,
      customerId, jobId: a.jobId,
      tipoOperacion: jobById.get(a.jobId)?.tipoOperacion ?? null,
      facturadoParcial: conParcial.has(a.id),
      parteFacturado: a.parteId != null && partesFacturados.has(a.parteId),
    }));

    // SCRUM-643: la zona del merchant, resuelta en el sitio único (`core/zonaDelMerchant`).
    const zona = zonaDelMerchant(await prisma.merchant.findUnique({
      where: { id: req.merchantId! }, select: { timezone: true },
    }));

    const { elegibles, descartados } = seleccionarConsolidablesDeCliente(candidatos, customerId, {
      desde: typeof req.query.desde === 'string' ? req.query.desde : null,
      hasta: typeof req.query.hasta === 'string' ? req.query.hasta : null,
      numeroDesde: typeof req.query.numeroDesde === 'string' ? req.query.numeroDesde : null,
      numeroHasta: typeof req.query.numeroHasta === 'string' ? req.query.numeroHasta : null,
      mes: typeof req.query.mes === 'string' ? req.query.mes : null,
    }, zona);

    const lineasById = new Map(albaranes.map((a) => [a.id, a.lineas]));
    const grupos = agruparPorMes(elegibles, zona).map((g) => {
      let base = 0;
      let cuota = 0;
      for (const a of g.albaranes) {
        const t = calcAlbaranTotales(lineasById.get(a.id) as AlbaranLinea[] | null);
        base += t.base;
        cuota += t.cuota;
      }
      return {
        mesKey: g.mesKey,
        mesLabel: mesNaturalLabel(g.mesKey),
        jobIds: g.jobIds,
        albaranes: g.albaranes.map((a) => ({ id: a.id, numero: a.numero, fecha: a.fecha, jobId: a.jobId })),
        base: base.toFixed(2),
        cuota: cuota.toFixed(2),
        total: (base + cuota).toFixed(2),
      };
    });

    return res.json({ customer, grupos, descartados });
  } catch (err: any) {
    console.error('[GET /admin/albaranes/consolidables]', err?.message || err);
    return res.status(500).json({ error: 'internal_error' });
  }
});

/**
 * POST /admin/albaranes/consolidar — SCRUM-171a · EMITIR LA RECAPITULATIVA A ÁMBITO CLIENTE.
 *
 * Es la mitad que SCRUM-70 dejó a medias: la vista previa por cliente existía (`/consolidables`)
 * pero NO había forma de emitir desde ahí — solo desde un Job (`/admin/jobs/:id/consolidar-albaranes`),
 * y un cliente factura por MES, no por Trabajo. Sin esto, SCRUM-171 (periodicidad) no puede existir:
 * no hay camino que facture «lo de este mes de este cliente» cuando sus albaranes vienen de varios
 * Trabajos.
 *
 * LA SELECCIÓN LA MANDA EL USUARIO, SIEMPRE. Se emite lo que venga en `albaranIds` y nada más —
 * el propio research de SCRUM-70 lo pide por la queja documentada de usuarios de Odoo con
 * agrupaciones automáticas que nadie confirma. A ámbito cliente eso no es recomendable: es
 * imprescindible, porque la selección deja de hacerla él parte a parte.
 *
 * FAIL-CLOSED: si UNO de los seleccionados no es elegible, no se emite NADA y se dice cuál y por
 * qué. Emitir «los que sí» dejaría facturas correctas mezcladas con una sorpresa, y una factura
 * emitida no se borra (regla 29).
 *
 * La emisión en sí (rotura del art. 13, transacción única, guard anti-doble y sellado VeriFactu
 * fuera del commit) es LA MISMA que la vía de Job: vive en `recapitulativa.service`.
 */
router.post('/consolidar', requireRole('admin'), async (req, res) => {
  try {
    const customerId = Number(req.body?.customerId);
    if (!cabeEnColumnaInt(customerId)) {
      return res.status(400).json({ error: 'customer_requerido', message: 'Indica el cliente.' });
    }
    // Tenancy (regla 2): el cliente tiene que ser de este merchant o no existe.
    const customer = await prisma.customer.findFirst({
      where: { id: customerId, merchantId: req.merchantId! },
      select: { id: true, name: true },
    });
    if (!customer) return res.status(404).json({ error: 'not_found' });

    const rawIds: any[] = Array.isArray(req.body?.albaranIds) ? req.body.albaranIds : [];
    const ids: number[] = Array.from(new Set<number>(rawIds.map((x) => Number(x)).filter((n) => cabeEnColumnaInt(n))));
    if (ids.length === 0) {
      return res.status(400).json({ error: 'seleccion_vacia', message: 'Selecciona al menos un parte de trabajo firmado.' });
    }

    const merchant = await prisma.merchant.findUnique({
      where: { id: req.merchantId },
      // SCRUM-1594: `llevaLibrosPorSii` lo exige `MerchantLike` cuando entre SCRUM-1585.
      select: { id: true, email: true, country: true, flags: true, defaultCurrency: true, taxId: true, llevaLibrosPorSii: true },
    });
    if (!merchant) return res.status(404).json({ error: 'not_found' });
    if (getEmissionMode(merchant) === 'receipt') {
      return res.status(409).json({ error: 'consolidacion_no_disponible', message: 'La factura recapitulativa no está disponible en este modo.' });
    }

    // Los albaranes, SIEMPRE por merchant; el cliente se comprueba después vía su Trabajo
    // (`Albaran` no guarda customerId: cuelga del Job, y 1 Job = 1 cliente).
    const albaranes = await prisma.albaran.findMany({
      where: { id: { in: ids }, merchantId: req.merchantId! },
    });
    if (albaranes.length !== ids.length) {
      return res.status(404).json({ error: 'albaran_no_encontrado', message: 'Alguno de los partes seleccionados no existe.' });
    }
    const jobs = await prisma.job.findMany({
      where: { id: { in: [...new Set(albaranes.map((a) => a.jobId))] }, merchantId: req.merchantId! },
      select: { id: true, customerId: true, tipoOperacion: true },
    });
    const jobById = new Map(jobs.map((j) => [j.id, j]));

    // SCRUM-170: quién tiene ya líneas facturadas por la vía parcial (no lleva `invoiceId`).
    const conParcial = new Set(
      (await prisma.albaranLineaFacturada.findMany({
        where: { merchantId: req.merchantId!, albaranId: { in: ids } },
        select: { albaranId: true },
        distinct: ['albaranId'],
      })).map((r) => r.albaranId),
    );
    // SCRUM-1986 · los albaranes cuyo PARTE ya se facturó tampoco entran (mismo motivo, `ya_facturado`).
    const partesFacturados = await partesYaFacturados(prisma, { merchantId: req.merchantId!, parteIds: albaranes.map((a) => a.parteId) });

    const candidatos: AlbaranCandidato[] = albaranes.map((a) => ({
      id: a.id, numero: a.numero, fecha: a.fecha, estado: a.estado,
      modoValoracion: a.modoValoracion, invoiceId: a.invoiceId,
      customerId: jobById.get(a.jobId)?.customerId ?? -1,
      jobId: a.jobId,
      tipoOperacion: jobById.get(a.jobId)?.tipoOperacion ?? null,
      facturadoParcial: conParcial.has(a.id),
      parteFacturado: a.parteId != null && partesFacturados.has(a.parteId),
    }));

    // SCRUM-643: misma resolución, mismo sitio único.
    const zona = zonaDelMerchant(await prisma.merchant.findUnique({
      where: { id: req.merchantId! }, select: { timezone: true },
    }));
    const { elegibles, descartados } = seleccionarConsolidablesDeCliente(candidatos, customerId, {}, zona);
    if (descartados.length > 0) {
      // Se devuelven TODOS los motivos, no solo el primero: quien seleccionó ocho partes
      // necesita saber cuáles quitar de una vez, no ir descubriéndolos de uno en uno.
      return res.status(409).json({
        error: descartados[0].motivo,
        message: descartados[0].mensaje,
        descartados,
      });
    }

    const lineasById = new Map(albaranes.map((a) => [a.id, a.lineas]));
    const grupos = agruparPorMes(elegibles, zona).map((g) => ({
      mesLabel: mesNaturalLabel(g.mesKey),
      albaranes: g.albaranes.map((a) => ({
        id: a.id, numero: a.numero, fecha: a.fecha, lineas: lineasById.get(a.id),
      })),
    }));

    const { facturas, sinSellar } = await emitirRecapitulativas(prisma, {
      merchantId: req.merchantId!,
      customerId,
      currency: merchant.defaultCurrency || 'EUR',
      taxId: merchant.taxId,
      grupos,
      actor: actorDeRequest(req),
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
        customer, facturas, sinSellar,
      });
    }

    return res.status(201).json({ ok: true, customer, facturas });
  } catch (err: any) {
    if (err?.message === 'consolidacion_concurrente') {
      return res.status(409).json(CONSOLIDACION_CONCURRENTE);
    }
    if (err?.message === 'consolidacion_no_disponible') {
      return res.status(409).json({ error: 'consolidacion_no_disponible', message: 'La factura recapitulativa no está disponible en este modo.' });
    }
    if (esCerrojoSaturado(err)) return res.status(ESTADO_CERROJO_SATURADO).json(cuerpoCerrojoSaturado());
    console.error('[POST /admin/albaranes/consolidar]', err?.message || err);
    return res.status(500).json({ error: 'internal_error' });
  }
});

// Condición 1 del OK (fotos): límites duros con 4xx claros.
const FOTO_MIME_ALLOWLIST = ['image/jpeg', 'image/png', 'image/webp'];
const FOTO_MAX_BYTES = 5 * 1024 * 1024; // ~5 MB por foto (decodificada)
const FOTOS_MAX_POR_ALBARAN = 10;
// Condición 2 del OK (firma): tope del data-URI base64 — el canvas del patrón del
// quote genera ~10-50 KB; 500 KB da margen de sobra sin permitir payloads absurdos.
const FIRMA_MAX_CHARS = 500_000;

type FindAlbaranResult =
  | { ok: false; status: 400 | 404 }
  | { ok: true; albaran: NonNullable<Awaited<ReturnType<typeof prisma.albaran.findFirst>>> };

// ── 🔴 SCRUM-849 · AQUI NO SE COMPROBABA DE QUIEN ES EL TRABAJO ──────────────────────────
//
// Este helper es la puerta por la que pasan ONCE handlers de `/admin/albaranes/:id` — las siete
// escrituras del censo, las cuatro admin-only y los dos GET de `/pdf` y `/fotos` — y solo
// filtraba por merchant (regla 2). El efecto medido: `GET /admin/albaranes/:id` devolvia 404
// sobre la obra de otro tecnico y `POST /admin/albaranes/:id/firmar` sobre ESE MISMO id
// funcionaba. Se podia firmar un albaran que no se podia ni abrir.
//
// 🔴 EL ARREGLO VA AQUI Y NO EN LOS ONCE SITIOS, y es lo importante del diff: once copias de una
// comprobacion de acceso divergen, y la que se queda atras no da error, da ACCESO. Un handler
// nuevo que use `findAlbaran` nace protegido sin que nadie se acuerde.
//
// Para el ADMIN no cambia nada: `seesOnlyOwnJobs('admin')` es false y no se pide el Trabajo, asi
// que las cuatro rutas con `requireRole('admin')` siguen costando los mismos viajes.
//
// 404 y no 403, igual que las tres lineas de arriba y que `GET /:id`: el codigo de estado no
// puede decirle si el documento existe.
async function findAlbaran(req: any): Promise<FindAlbaranResult> {
  const id = Number(req.params.id);
  if (!cabeEnColumnaInt(id)) return { ok: false, status: 400 };
  const albaran = await prisma.albaran.findFirst({ where: { id, merchantId: req.merchantId } });
  if (!albaran) return { ok: false, status: 404 };
  if (seesOnlyOwnJobs(req.userRole)) {
    const job = await prisma.job.findFirst({
      where: { id: albaran.jobId, merchantId: req.merchantId },
      select: SELECT_DUENOS,
    });
    if (!esSuyoElTrabajo(job, req.teamMemberId)) return { ok: false, status: 404 };
  }
  return { ok: true, albaran };
}

// PATCH /admin/albaranes/:id — editar lineas/notas/fecha SOLO si no está firmado.
// Cada edición: version++ + traza en AuditLog (decisión fundador: sin historial de filas).
router.patch('/:id', async (req, res) => {
  try {
    const found = await findAlbaran(req);
    if (!found.ok) return res.status(found.status).json({ error: found.status === 400 ? 'invalid_id' : 'not_found' });
    const { albaran } = found;
    // SCRUM-1712: valorar es del admin — ni valorar, ni cambiar el precio de la oficina, ni
    // desvalorar (por eso va contra el modo ACTUAL). Antes de nada más: la petición ENTERA.
    if (!seesAllJobs(req.userRole)) {
      const campoAdmin = adminOnlyAlbaranField(
        { modoValoracion: req.body?.modoValoracion, lineas: req.body?.lineas },
        albaran.modoValoracion === 'VALORADO' ? 'VALORADO' : 'SIN_VALORAR',
      );
      if (campoAdmin) {
        return res.status(403).json({ error: 'forbidden', required_role: 'admin', field: campoAdmin });
      }
    }
    if (albaran.estado === 'firmado') {
      return res.status(409).json({ error: 'albaran_locked', message: 'Un albarán firmado está congelado: no se puede editar.' });
    }

    // ── 🔴 SCRUM-361 (H6 · fase 2) · ¿SIGUE SIENDO EL ALBARÁN QUE ESTE EDITOR ABRIÓ? ──────────
    //
    // Aquí abajo se hacía `version: { increment: 1 }` A CIEGAS. Dos pestañas —o dos personas del
    // mismo equipo— abrían el mismo albarán, y la segunda en guardar PISABA a la primera sin que
    // nada lo dijera: ni error, ni aviso, ni rastro. El AuditLog registraba «de v:3 a v:4» como si
    // hubiera sido una edición normal. **El último que escribe ganaba, en silencio.**
    //
    // Se comprueba ANTES de validar líneas y fechas a propósito: si el documento ya no es el que
    // este editor tenía delante, lo que traiga da igual — y devolver primero el 400 de una fecha
    // mal escrita mandaría a corregir un formulario que de todas formas no se va a guardar.
    //
    // ⚠️ NO se recalcula ningún hash, ni aquí ni en el navegador: la fase 1 midió por qué (H0 ·
    // SCRUM-355 · P4) y esta fase no cambia esa decisión. `Albaran.version` ya es «el contenido
    // cambió», y el editor solo tiene que devolver el entero que se le mandó.
    const mismaVersion = puedeEditarEstaVersion(req.body?.version, albaran.version);
    if (!mismaVersion.ok) {
      // Sin `message`: el texto que lee el PROFESIONAL lo aprueba el asesor (regla 30) y todavía
      // no está aprobado. El dashboard cae a su texto de siempre —«No se pudo guardar el
      // albarán.»—, que es cierto. Propuesta en `docs/master/SCRUM-361.md` § fase 2.
      return res.status(409).json({ error: mismaVersion.error });
    }

    const data: any = {};
    const cambios: string[] = [];

    // SCRUM-65: el modo de valoración se puede cambiar SOLO en 'borrador' (congelado
    // desde 'emitido', mismo espíritu que el resto del documento).
    let modoEfectivo: AlbaranModoValoracion =
      albaran.modoValoracion === 'VALORADO' ? 'VALORADO' : 'SIN_VALORAR';
    if (req.body?.modoValoracion !== undefined) {
      if (albaran.estado !== 'borrador') {
        return res.status(409).json({
          error: 'albaran_locked',
          message: 'El modo de valoración solo se puede cambiar mientras el albarán está en borrador.',
        });
      }
      const m = String(req.body.modoValoracion);
      if (!ALBARAN_MODOS_VALORACION.includes(m as AlbaranModoValoracion)) {
        return res.status(400).json({ error: 'modo_valoracion_invalido' });
      }
      modoEfectivo = m as AlbaranModoValoracion;
      data.modoValoracion = modoEfectivo;
      cambios.push('modoValoracion');
    }

    if (req.body?.lineas !== undefined) {
      // 🔴 SCRUM-684 · LA OTRA PUERTA, QUE NO TENÍA GUARD NINGUNO.
      //
      // Medido: el `POST` traía el `job_without_quote` y este `PATCH` **no**. O sea que el agujero
      // que aquel guard decía tapar ya estaba abierto por aquí — un albarán anterior al guard se
      // podía parchear con cualquier `quoteLineIndex` y nada lo validaba, porque
      // `contarLineasDePresupuesto` devuelve `undefined` sin presupuesto y entonces `validarLineas`
      // **conserva el índice tal cual**.
      //
      // El invariante es el mismo en las dos: ninguna línea puede decir que viene de un
      // presupuesto que no existe. Una avería sin líneas enlazadas pasa por las dos.
      const jobDelAlbaran = await prisma.job.findFirst({
        where: { id: albaran.jobId, merchantId: req.merchantId }, select: { quoteId: true },
      });
      const vOrigen = veredictoAlbaranSinPresupuesto(jobDelAlbaran?.quoteId != null, req.body.lineas);
      if (!vOrigen.ok) {
        return res.status(409).json({ error: vOrigen.error, message: vOrigen.message });
      }
      // SCRUM-367: mismo rango real que al crear. ESTE es el punto donde el índice se perdía.
      const nLineasQuote = await contarLineasDePresupuesto(albaran.jobId, req.merchantId!);
      const v = validarLineas(req.body.lineas, modoEfectivo, nLineasQuote);
      if (!v.ok) return res.status(400).json({ error: 'lineas_invalidas', message: v.error });
      data.lineas = v.lineas;
      cambios.push('lineas');
    } else if (data.modoValoracion !== undefined) {
      // Cambia el modo sin mandar líneas nuevas: revalidar las EXISTENTES contra el
      // modo nuevo (evita dejar un VALORADO con líneas sin precio, o viceversa).
      const v = validarLineas(albaran.lineas, modoEfectivo);
      if (!v.ok) {
        return res.status(400).json({
          error: 'lineas_invalidas',
          message: `Las líneas actuales no encajan con el nuevo modo: ${v.error}`,
        });
      }
    }
    // ── SCRUM-607 (ALB-02) · EL INTERRUPTOR DEL PAPEL, Y SU CANDADO PROPIO ────────────────
    //
    // 🔴 SE PUEDE TOCAR EN `borrador` Y EN `emitido`; se congela al FIRMAR. Y aqui NO se copia el
    // candado de `modoValoracion` a proposito: aquel se congela en `emitido` porque CAMBIA EL
    // IMPORTE, y un importe que se mueve despues de emitir es otro documento. Este solo cambia
    // QUE SE IMPRIME, y el caso real es de un profesional de verdad: «ya lo emiti y ahora me lo
    // piden sin precios». Al firmar si se congela: ahi el papel es prueba de lo entregado.
    //
    // ⚠️ AL SIGUIENTE QUE QUIERA UNIFICARLO CON `modoValoracion`: ese es el motivo de por que no.
    if (req.body?.ocultarPreciosEnDocumento !== undefined) {
      if (!sePuedeCambiarOcultarPrecios(albaran.estado)) {
        return res.status(409).json({
          error: 'albaran_locked',
          message: 'Este albaran ya esta firmado: lo que muestra el documento no se puede cambiar.',
        });
      }
      // Booleano ESTRICTO. Un `Boolean(req.body...)` convertiria la cadena "false" en `true`, que
      // en este campo significa ensenar los precios de alguien a su cliente.
      if (typeof req.body.ocultarPreciosEnDocumento !== 'boolean') {
        return res.status(400).json({ error: 'ocultar_precios_invalido' });
      }
      data.ocultarPreciosEnDocumento = req.body.ocultarPreciosEnDocumento;
      cambios.push('ocultarPreciosEnDocumento');
    }
    if (req.body?.notas !== undefined) {
      data.notas = String(req.body.notas || '').slice(0, 2000) || null;
      cambios.push('notas');
    }
    // SCRUM-593 (DOC-03) · el texto libre de CABECERA. Se trata EXACTAMENTE como `notas` —el
    // campo hermano, que es el PIE de este mismo documento— tope incluido: dos límites distintos
    // para dos textos del mismo papel serían una trampa para el profesional.
    //
    // 🔴 Y AQUÍ NO HAY `docFooterText`: el pie de este documento es `notas`, la línea de arriba.
    // No se duplica. Que esa columna NO exista está comprobado contra `information_schema`.
    if (req.body?.docHeaderText !== undefined) {
      data.docHeaderText = String(req.body.docHeaderText || '').slice(0, 2000) || null;
      cambios.push('docHeaderText');
    }
    // SCRUM-300 (C5): DOS fechas —la del documento y la de ENTREGA— con la misma regla y UNA
    // sola salida de error. Se hizo así a propósito: duplicar el `return 400 invalid_date` habría
    // añadido una respuesta pública más sin texto humano, y el trinquete de SCRUM-275 lo cazó al
    // primer intento. Menos ramas, y el tope de respuestas mudas se queda donde estaba.
    //
    // `fechaEntrega` admite vaciarse (''→null); `fecha` no, porque el documento siempre tiene una.
    let fechaInvalida = false;
    const leerFecha = (valor: unknown, admiteVacio: boolean): Date | null => {
      const bruto = String(valor ?? '').trim();
      if (!bruto && admiteVacio) return null;
      const d = new Date(bruto);
      if (isNaN(d.getTime())) { fechaInvalida = true; return null; }
      return d;
    };

    if (req.body?.fecha !== undefined) {
      const d = leerFecha(req.body.fecha, false);
      if (!fechaInvalida) { data.fecha = d; cambios.push('fecha'); }
    }
    if (req.body?.fechaEntrega !== undefined) {
      const d = leerFecha(req.body.fechaEntrega, true);
      if (!fechaInvalida) { data.fechaEntrega = d; cambios.push('fechaEntrega'); }
    }
    if (fechaInvalida) return res.status(400).json({ error: 'invalid_date' });
    // SCRUM-300 (C5): LUGAR DE ENTREGA. Se edita aquí —preparando el documento— y NO en el
    // momento de firmar: teclear una dirección con el cliente delante y las manos sucias es
    // justo la fricción en obra que el ticket manda evitar. ⚠️ Vacío se guarda como NULL,
    // nunca se sustituye por el domicilio fiscal (suelo del ticket).
    if (req.body?.lugarEntrega !== undefined) {
      data.lugarEntrega = normalizarLugarEntrega(req.body.lugarEntrega);
      cambios.push('lugarEntrega');
    }
    if (cambios.length === 0) return res.status(400).json({ error: 'nothing_to_update' });

    // SCRUM-1302o: se escribe SÓLO sobre el albarán que se leyó. Con `where: { id }`, lo comprobado
    // arriba podía dejar de ser cierto antes de escribir: una firma en medio (no sube `version`) y la
    // edición caía sobre un albarán FIRMADO; otra edición en medio y ésta la pisaba en silencio.
    // Quien choca recibe lo que esta ruta ya contesta a una petición nueva: ningún texto nuevo.
    let updated;
    try {
      updated = await prisma.albaran.update({
        where: { id: albaran.id, estado: albaran.estado, version: albaran.version },
        data: { ...data, version: { increment: 1 } },
      });
    } catch (e: any) {
      if (e?.code !== 'P2025') throw e;
      const ahora = await prisma.albaran.findFirst({
        where: { id: albaran.id, merchantId: req.merchantId },
        select: { estado: true },
      });
      if (!ahora) return res.status(404).json({ error: 'not_found' });
      if (ahora.estado === 'firmado') {
        return res.status(409).json({ error: 'albaran_locked', message: 'Un albarán firmado está congelado: no se puede editar.' });
      }
      return res.status(409).json({ error: ERROR_ALBARAN_CAMBIADO_AL_EDITAR });
    }
    recordAudit({
      merchantId: req.merchantId,
      teamMemberId: (req as any).teamMemberId ?? null,
      action: 'albaran_editado',
      entityType: 'albaran',
      entityId: albaran.id,
      meta: { cambios, deVersion: albaran.version, aVersion: updated.version },
      ip: requestIp(req),
    });
    return res.json(albaranParaElRol(serializeAlbaran(updated), req.userRole)); // SCRUM-1707
  } catch (err: any) {
    console.error('[PATCH /admin/albaranes/:id]', err?.message || err);
    return res.status(500).json({ error: 'internal_error' });
  }
});

// POST /admin/albaranes/:id/emitir — borrador→emitido (idempotente si ya emitido).
/**
 * GET /admin/albaranes/:id — SCRUM-302 (C2): lo que necesita la PÁGINA de detalle.
 *
 * No existía: el albarán solo se leía dentro del detalle del Trabajo, como una fila de la pila de
 * DOCUMENTOS. Una página propia necesita poder cargarse sola (enlace directo, recarga, «atrás»).
 *
 * Devuelve el albarán serializado + lo que el RAIL de solo lectura enseña + el estado de
 * facturación DERIVADO. Ese derivado se calcula aquí, con las mismas piezas que usa
 * `facturar-parcial`, y viaja con sus TRES valores: aplanarlo a un booleano perdería el `parcial`,
 * que en una obra por fases es el caso normal.
 */
router.get('/:id', async (req, res) => {
  try {
    const id = Number(req.params.id);
    if (!cabeEnColumnaInt(id)) return res.status(400).json({ error: 'invalid_id' });

    const albaran = await prisma.albaran.findFirst({ where: { id, merchantId: req.merchantId } });
    if (!albaran) return res.status(404).json({ error: 'not_found' });

    const job = await prisma.job.findFirst({
      where: { id: albaran.jobId, merchantId: req.merchantId },
      select: {
        id: true, titulo: true, direccion: true, customerId: true, quoteId: true,
        operarioId: true, assignedUserId: true, // SCRUM-467: los dos ejes de «es suyo»
        // SCRUM-650 (T1) paso B · el TERCER eje. Sin traerlo, `loVe` decidiria con dos y un
        // tecnico asignado por la tabla no podria abrir el albaran de SU trabajo.
        assignees: { select: { teamMemberId: true } },
      },
    });

    // 🔴 SCRUM-467 · AQUÍ NO SE FILTRABA NADA, Y ES LO QUE ESTE TICKET CIERRA.
    //
    // Bastaba el id —enteros consecutivos— para que un técnico abriera CUALQUIER albarán del
    // negocio y se llevara el **nombre del cliente y la dirección de la obra** de un Trabajo que no
    // es suyo. La puerta principal se lo niega (`GET /admin/jobs` filtra desde SCRUM-23/147) y esta
    // se lo servía por detrás.
    //
    // 404 y no 403 a propósito: es la misma respuesta que da un albarán de otro merchant tres
    // líneas más arriba, así que el código de estado no le dice si el documento existe.
    if (seesOnlyOwnJobs(req.userRole)) {
      const suyo = job != null
        // SCRUM-650 (T1) paso B · el TERCER eje se AÑADE; los dos de SCRUM-467 se quedan tal cual.
        // Escritos aqui y no via `loVe` a proposito: el guard de SCRUM-467 comprueba ESTA LINEA por
        // su texto, y sustituirla lo ponia en rojo sin que la garantia cambiara ni un apice. Es un
        // rojo de FORMA, y su test es de otro carril: se amplia sin tocarlo (regla 9).
        && (job.operarioId === req.teamMemberId || job.assignedUserId === req.teamMemberId
          || (job.assignees ?? []).some((a) => a.teamMemberId === req.teamMemberId));
      if (!suyo) return res.status(404).json({ error: 'not_found' });
    }
    const cliente = job?.customerId
      ? await prisma.customer.findFirst({
          where: { id: job.customerId, merchantId: req.merchantId },
          // SCRUM-1302 (F) · los números se leen para decidir el canal y NO salen de aquí.
          select: { id: true, name: true, phone: true, mobile: true },
        })
      : null;
    // SCRUM-1302 (F) · ¿hay a quién mandarle el WhatsApp? Con la MISMA función que da el 409
    // `customer_missing_phone` en los dos envíos (`albaranWhatsApp.service.ts`): sin canal, esos
    // botones sólo saben fallar y la pantalla no los ofrece. Viaja resuelto, sin el número.
    const customer = cliente
      ? { id: cliente.id, name: clienteDelDocumento(albaran, cliente).name, puedeRecibirWhatsApp: !!canalDeWhatsApp(cliente) } // SCRUM-1650b · el nombre que quedó ESCRITO al emitir (sugerencia del firmante, albaranDetailView.js)
      : null;

    // SCRUM-302 · EL PRESUPUESTO DE ORIGEN, Y ES DEL DOCUMENTO — NO DE LAS LÍNEAS.
    //
    // Se resuelve por `Job.quoteId`: el albarán cuelga de un Trabajo y el Trabajo nació de un
    // presupuesto. Lo que NO se hace aquí, y no es olvido: emparejar las líneas del albarán con
    // las del presupuesto. `AlbaranLinea.quoteLineIndex` existe desde SCRUM-367, pero **no cubre
    // todos los casos** — no lo hay en modo `SIN_VALORAR`, solo lo escribe el prellenado, y el
    // índice no dice de QUÉ presupuesto es. Un vínculo que es cierto a veces no puede presentarse
    // como procedencia de cada línea.
    //
    // La forma es la de `jobs.routes.ts:275` (`number` con caída al `id`), no una nueva: dos
    // formas del mismo dato acaban divergiendo y el pro ve dos números para un presupuesto.
    const quote = job?.quoteId
      ? await prisma.quote.findFirst({
          where: { id: job.quoteId, merchantId: req.merchantId },
          select: { id: true, quoteNumber: true, revision: true }, // SCRUM-1444c: la revisión se pide, no se supone 0
        })
      : null;

    const lineas = (Array.isArray(albaran.lineas) ? albaran.lineas : []) as any[];
    const libro = await prisma.albaranLineaFacturada.findMany({
      where: { merchantId: req.merchantId, albaranId: albaran.id },
      select: { lineaIndex: true, cantidad: true, invoiceId: true },
    });
    const facturado = facturadoPorLinea(libro);
    const estadoFacturacion = estadoCobroAlbaran(lineas, facturado, !!albaran.invoiceId);
    // SCRUM-1302 (G) · ¿caben más fotos? Contado contra el MISMO tope que da el 409 `max_fotos` al
    // subir: con las plazas llenas, «Añadir foto» sólo sabe fallar y la pantalla no lo ofrece.
    const fotos = await prisma.attachment.count({
      where: { merchantId: req.merchantId, entityType: 'albaran', entityId: albaran.id },
    });
    // SCRUM-49b · lo que de verdad pasó con el último WhatsApp «para firmar». Sólo LEE.
    const entregaParaFirmar = await leerEntregaParaFirmar(req.merchantId, albaran.id, albaran.enviadoParaFirmaAt);
    const copiaFirmada = await leerCopiaFirmada(req.merchantId, albaran); // SCRUM-1762bu

    // SCRUM-1707 · el objeto ENTERO pasa por el recorte, no sólo `serializeAlbaran`: así lo que se
    // añada abajo mañana con dinero dentro cae en la misma regla en vez de saltársela.
    return res.json(albaranParaElRol({
      ...serializeAlbaran(albaran),
      // El rail: contexto de solo lectura. Nada de aquí es accionable desde esta página.
      job: job ? { id: job.id, titulo: job.titulo, direccion: job.direccion } : null,
      customer,
      // Del DOCUMENTO. `null` cuando el Trabajo no vino de un presupuesto (`Job.quoteId` es
      // nullable): el rail lo omite en vez de pintar un enlace que no lleva a ningún sitio.
      quote: quote
        ? { id: quote.id, number: quote.quoteNumber ?? quote.id,
            numeroVisible: numeroVisibleDelPresupuesto(quote) } // SCRUM-1444c: `number` sigue mientras S4 migra
        : null,
      // Los TRES valores, no un booleano (SCRUM-170/302).
      estadoFacturacion,
      // Lo que queda por facturar, por línea: es lo que hace verdadero el «parcial».
      pendientes: pendientePorLinea(lineas, facturado),
      // Derivado, NO un estado (Parte L intacta): el modelo solo tiene borrador|emitido|firmado.
      enviadoParaFirma: !!albaran.enviadoParaFirmaAt && albaran.estado === 'emitido',
      // SCRUM-49b · `enviadoParaFirma` dice que se INTENTÓ (la marca se escribe antes de llamar a
      // Meta), no que llegara. Lo que se puede afirmar sale de aquí: entregado · aceptado ·
      // fallido (en el acto o después) · sin rastro · no se pudo leer · nunca enviado.
      entregaParaFirmar,
      copiaFirmada, // SCRUM-1762bu · cómo acabó la copia del cliente; `null` sin firmar
      // SCRUM-49c · la credencial de la página pública de firma (`/albaran/<token>`), para que el
      // comercio pueda copiar el enlace: el mismo precedente que `quote.payToken` e `invoice.payToken`,
      // y la misma credencial que ya viaja dentro del WhatsApp. Va AQUÍ y no en `serializeAlbaran`, a
      // propósito: sale sólo en la ficha, que ya pasó por tenencia y por «es suyo» (SCRUM-467), y no en
      // listas ni en otras respuestas. `null` hasta el primer envío para firmar, que es quien lo crea:
      // esta ruta sólo LEE, no lo genera.
      firmaToken: albaran.firmaToken ?? null,
      cabenMasFotos: fotos < FOTOS_MAX_POR_ALBARAN, // SCRUM-1302 (G)
    }, req.userRole));
  } catch (err: any) {
    console.error('[GET /admin/albaranes/:id]', err?.message || err);
    return res.status(500).json({ error: 'internal_error' });
  }
});

router.post('/:id/emitir', async (req, res) => {
  try {
    const found = await findAlbaran(req);
    if (!found.ok) return res.status(found.status).json({ error: found.status === 400 ? 'invalid_id' : 'not_found' });
    const { albaran } = found;
    if (albaran.estado === 'emitido') return res.json(albaranParaElRol(serializeAlbaran(albaran), req.userRole)); // idempotente · SCRUM-1707
    if (!canTransitionAlbaran(albaran.estado, 'emitido')) {
      return res.status(409).json({ error: 'invalid_transition', from: albaran.estado, to: 'emitido' });
    }
    // SCRUM-1673 · UN ALBARÁN SIN LÍNEAS NO SE EMITE. Medido en yaqu.app (SCRUM-1658): un borrador
    // con `lineas: []` salía numerado y emitido, listo para firmar sin decir qué se hizo. El
    // borrador vacío SÍ se puede crear (es un documento a medias); lo que no puede es salir.
    // Fail-closed: un `lineas` que no es lista cuenta como vacío. DESPUÉS de la salida idempotente
    // —un emitido viejo se devuelve tal cual, no se reescribe— y ANTES de congelar nada. Solo el
    // código: no hay texto firmado para este caso (regla 39); la pantalla lo traduce (SCRUM-1659).
    if (!Array.isArray(albaran.lineas) || albaran.lineas.length === 0) {
      return res.status(409).json({ error: 'albaran_sin_lineas' });
    }

    // ── SCRUM-841 · EL CLIENTE SE CONGELA AQUÍ, AL EMITIR ──────────────────────────────────
    //
    // Hasta hoy este `update` mandaba exactamente `{ estado: 'emitido' }` —medido corriendo, con
    // este mismo handler— y las cinco columnas de `albaranes` que SCRUM-729 dejó aplicadas se
    // quedaban a NULL. El documento entregado reimprimía entonces el cliente de HOY.
    //
    // 🔴 DESPUÉS de la comprobación de transición, y no antes: un 409 no debe costar dos viajes.
    // Y ANTES del `update`, que es el único que hay: el congelado viaja DENTRO de la escritura
    // que ya se hacía, así que esta ruta pasa de 2 viajes a 4 y sigue sin abrir transacción.
    //
    // 🔴 Y NO SE RE-CONGELA: la salida idempotente de tres líneas más arriba devuelve el albarán
    // ya emitido sin tocarlo. Re-congelar al segundo POST reescribiría el retrato con la ficha de
    // hoy — que es el defecto entero, colado por la puerta del reintento.
    const job = await prisma.job.findFirst({
      where: { id: albaran.jobId, merchantId: req.merchantId },
      select: { customerId: true },
    });
    // Inalcanzable por construcción —`findAlbaran` ya acotó por merchant y `Job.customerId` es
    // `Int` no nulo— y se falla cerrado igualmente: emitir sin poder congelar sería emitir el
    // documento sin retrato, que es justo lo que este ticket cierra. 404 como el resto del fichero.
    if (!job) return res.status(404).json({ error: 'not_found' });
    // `congelarCliente` es el de SCRUM-729, sin una línea nueva: filtra por merchant (regla 2) y
    // lanza si la ficha no está. Se reutiliza en vez de copiar sus cinco asignaciones porque dos
    // sitios que derivan el mismo dato acaban divergiendo.
    const clienteCongelado = await congelarCliente(prisma, req.merchantId!, job.customerId);

    const updated = await prisma.albaran.update({
      where: { id: albaran.id },
      // El estado y el retrato salen JUNTOS de `datosDeAlbaranEmitido`, y el cliente es parámetro
      // obligatorio: un emisor que se olvide del congelado no compila.
      data: datosDeAlbaranEmitido(clienteCongelado),
    });
    return res.json(albaranParaElRol(serializeAlbaran(updated), req.userRole)); // SCRUM-1707
  } catch (err: any) {
    console.error('[POST /admin/albaranes/:id/emitir]', err?.message || err);
    return res.status(500).json({ error: 'internal_error' });
  }
});

/**
 * POST /admin/albaranes/:id/duplicar — SCRUM-302 (C2).
 *
 * En una reforma de tres semanas cada día es un parte. Duplicar el de ayer y ajustar cantidades
 * ahorra casi todo el trabajo de rellenarlo.
 *
 * 🔴 QUÉ VIAJA Y QUÉ NO **NO SE DECIDE AQUÍ**: lo decide `albaranDuplicado.ts`, que clasifica los
 * campos del modelo en «describe el trabajo» y «es un hecho que ocurrió», y cuyo guard falla si
 * aparece un campo SIN CLASIFICAR. Escribir aquí la lista de campos a copiar sería la lista que
 * envejece en silencio — y si el campo nuevo es evidencial, el duplicado afirmaría algo que no pasó.
 *
 * ⚠️ EL NÚMERO SE RESERVA DENTRO DE LA TRANSACCIÓN. Con `allocateAlbaranNumber` fuera, dos
 * duplicados simultáneos se llevan el MISMO `ALB-YYYY-NNN`, y un número de albarán repetido no es
 * un problema de interfaz: es un problema de documento. Mismo patrón que el alta
 * (`jobs.routes.ts:674`), no uno nuevo.
 */
router.post('/:id/duplicar', async (req, res) => {
  try {
    const found = await findAlbaran(req);
    if (!found.ok) return res.status(found.status).json({ error: found.status === 400 ? 'invalid_id' : 'not_found' });
    const { albaran } = found;

    const copia = await prisma.$transaction(async (tx) => {
      const numero = await allocateAlbaranNumber(tx, req.merchantId!);
      return tx.albaran.create({ data: { ...datosDuplicado(albaran as any), numero } as any });
    });
    return res.status(201).json(albaranParaElRol(serializeAlbaran(copia), req.userRole)); // SCRUM-1707
  } catch (err: any) {
    console.error('[POST /admin/albaranes/:id/duplicar]', err?.message || err);
    // SCRUM-728 · el cerrojo de serie no dio turno a tiempo. No es un fallo del servidor ni del
    // profesional: es cola. La transaccion se deshizo entera —ni documento, ni numero consumido—,
    // asi que repetir la misma accion unos segundos despues sale bien.
    if (esCerrojoSaturado(err)) return res.status(ESTADO_CERROJO_SATURADO).json(cuerpoCerrojoSaturado());
    return res.status(500).json({ error: 'internal_error' });
  }
});

// POST /admin/albaranes/:id/firmar — firma del cliente EN EL MÓVIL DEL PRO (canvas).
// Solo desde 'emitido'. Firmado = terminal y congelado; el PDF se regenera con la firma.
router.post('/:id/firmar', async (req, res) => {
  try {
    const found = await findAlbaran(req);
    if (!found.ok) return res.status(found.status).json({ error: found.status === 400 ? 'invalid_id' : 'not_found' });
    const { albaran } = found;
    if (albaran.estado === 'firmado') {
      return res.status(409).json({ error: 'albaran_locked', message: 'Este albarán ya está firmado.' });
    }
    if (!canTransitionAlbaran(albaran.estado, 'firmado')) {
      return res.status(409).json({ error: 'invalid_transition', from: albaran.estado, to: 'firmado', message: 'Emite el albarán antes de firmarlo.' });
    }

    const signatureData = String(req.body?.signatureData || '');
    if (!/^data:image\/(png|jpeg);base64,/.test(signatureData) || (signatureData.length <= FIRMA_MAX_CHARS && !firmaAdmisible(signatureData))) {
      return res.status(400).json({ error: 'firma_invalida', message: 'La firma debe ser una imagen PNG o JPEG (data-URI base64).' });
    }
    if (signatureData.length > FIRMA_MAX_CHARS) {
      return res.status(413).json({ error: 'firma_demasiado_grande', message: 'La firma supera el tamaño máximo permitido.' });
    }

    // SCRUM-300 (C5): quién firma y en calidad de qué llegan CON la firma. Se resuelven ANTES de
    // sellar —por eso no rompen el hash— y un valor inválido corta la firma en vez de guardarse
    // a medias: el documento no puede quedar diciendo algo que nadie eligió.
    const calidad = resolverCalidadFirmante({
      ranura: req.body?.firmadoPorCalidad,
      textoLibre: req.body?.firmadoPorCalidadOtro,
    });
    if (!calidad.ok) return res.status(400).json({ error: calidad.error, message: calidad.message });
    // SCRUM-300: el nombre es OBLIGATORIO al firmar (columna nullable por las filas viejas; el
    // acto de firmar lo exige). Ver `exigirNombreFirmante` para el porqué de las dos reglas.
    const nombre = exigirNombreFirmante(req.body?.firmadoPorNombre);
    if (!nombre.ok) return res.status(400).json({ error: nombre.error, message: nombre.message });
    const firmadoPorNombre = nombre.nombre;

    const firmadoAt = new Date();
    // SCRUM-68: sella evidencias (canal in situ, sin token). ip/ua se guardan pero NUNCA
    // se exponen (serializeAlbaran no los saca; el PDF solo pinta hash/firmante/canal).
    const evidencia = await buildFirmaEvidencia({
      albaran,
      canal: 'in_situ',
      ip: requestIp(req),
      ua: (req.headers['user-agent'] as string) || null,
      tokenId: null,
      firmadoAt,
      firmadoPorNombre,
      firmadoPorCalidad: calidad.valor,
    });
    // SCRUM-1302k: la firma se escribe SÓLO si el albarán sigue en el estado que se leyó. Con
    // `where: { id }`, dos peticiones a la vez (el reintento de la firma, o la cola sin cobertura
    // al volver la red) leían las dos `emitido` y escribían las dos: quedaba el SEGUNDO trazo.
    // Mismo patrón que la firma remota (SCRUM-1302j). Quien llega tarde no regenera el PDF.
    // SCRUM-1302o: y la VERSIÓN leída también. La evidencia de arriba sella el contenido LEÍDO; si
    // alguien lo edita en medio (el PATCH sube `version`), escribir dejaría la evidencia de uno y la
    // fila del otro.
    let updated;
    try {
      updated = await prisma.albaran.update({
        where: { id: albaran.id, estado: albaran.estado, version: albaran.version },
        data: {
          estado: 'firmado', signatureUrl: signatureData, firmadoAt, evidenciaFirma: evidencia as any,
          firmadoPorNombre, firmadoPorCalidad: calidad.valor,
        },
      });
    } catch (e: any) {
      if (e?.code !== 'P2025') throw e;
      // Se vuelve a leer y se contesta lo mismo que contestaría una petición nueva: los mismos
      // textos, ya aprobados, de las puertas de arriba, literales y con su `message` (SCRUM-275).
      const ahora = await prisma.albaran.findFirst({
        where: { id: albaran.id, merchantId: req.merchantId },
        select: { estado: true, version: true },
      });
      if (!ahora) return res.status(404).json({ error: 'not_found' });
      if (ahora.estado === 'firmado') {
        return res.status(409).json({ error: 'albaran_locked', message: 'Este albarán ya está firmado.' });
      }
      if (ahora.estado === albaran.estado && ahora.version !== albaran.version) {
        // Texto aprobado en SCRUM-1302 c.19467 (docs/microcopy/2026-10-14-SCRUM-1302-albaran-cambiado-en-obra.md).
        return res.status(409).json({ error: ERROR_ALBARAN_CAMBIADO, message: 'El albarán ha cambiado mientras lo firmabas. Vuelve a abrirlo para firmar la versión actual.' });
      }
      return res.status(409).json({ error: 'invalid_transition', from: ahora.estado, to: 'firmado', message: 'Emite el albarán antes de firmarlo.' });
    }
    // Regenerar el PDF YA con el bloque de firma (force). Si el PDF falla, la firma
    // queda registrada igualmente (el GET /pdf lo regenerará bajo demanda).
    const pdf = await ensureAlbaranPdf(albaran.id, true).catch((e) =>
      console.error('[albaranes] PDF tras firmar:', e?.message || e),
    );
    await soltarPdfDeUnSoloUso(pdf); // SCRUM-1762aq: si no se pudo guardar, no se deja suelto
    return res.json(albaranParaElRol(serializeAlbaran({ ...updated, pdfUrl: `/admin/albaranes/${updated.id}/pdf` }), req.userRole)); // SCRUM-1707
  } catch (err: any) {
    console.error('[POST /admin/albaranes/:id/firmar]', err?.message || err);
    return res.status(500).json({ error: 'internal_error' });
  }
});

// GET /admin/albaranes/:id/pdf — regenera si falta (disco Railway efímero) y sirve.
router.get('/:id/pdf', async (req, res) => {
  try {
    const found = await findAlbaran(req);
    if (!found.ok) return res.status(found.status).json({ error: found.status === 400 ? 'invalid_id' : 'not_found' });
    const { albaran } = found;
    // SCRUM-1744 · el operario baja el papel SIN precios (Q2 de c.21547): la pantalla ya se los
    // escondía y este botón se los daba.
    const { diskPath, numero, deUnSoloUso } = await ensureAlbaranPdf(albaran.id, false, { sinPrecios: pdfDelAlbaranSinPrecios(req.userRole) });
    // SCRUM-1762ap · el sin firmar y el del operario se hacen para esta petición: servidos, se borran. Y el firmado que no se pudo guardar.
    if (deUnSoloUso) finished(res, () => { void soltarPdfDeUnSoloUso({ diskPath, deUnSoloUso }); });
    res.setHeader('Content-Type', 'application/pdf');
    res.setHeader('Content-Disposition', `inline; filename="${numero}.pdf"`);
    // SCRUM-822 · `root` obligatorio: sin él `send` aplica su regla de dotfiles a la ruta
    // ABSOLUTA entera y devuelve 404 si el árbol vive bajo un directorio con punto.
    return res.sendFile(path.basename(diskPath), { root: path.dirname(diskPath) });
  } catch (err: any) {
    console.error('[GET /admin/albaranes/:id/pdf]', err?.message || err);
    return res.status(500).json({ error: 'internal_error' });
  }
});

// POST /admin/albaranes/:id/fotos — adjunta foto vía Attachment (entityType:'albaran').
// Límites (condición 1 del OK): mime allowlist, ~5 MB/foto, máx. 10 fotos, 4xx claros.
// Un albarán firmado está congelado: tampoco admite fotos nuevas.
router.post('/:id/fotos', async (req, res) => {
  try {
    const found = await findAlbaran(req);
    if (!found.ok) return res.status(found.status).json({ error: found.status === 400 ? 'invalid_id' : 'not_found' });
    const { albaran } = found;
    if (albaran.estado === 'firmado') {
      return res.status(409).json({ error: 'albaran_locked', message: 'Un albarán firmado está congelado: no admite fotos nuevas.' });
    }

    const mime = String(req.body?.mime || '');
    if (!FOTO_MIME_ALLOWLIST.includes(mime)) {
      return res.status(415).json({ error: 'mime_no_permitido', message: 'Formatos permitidos: JPEG, PNG o WebP.' });
    }
    // data: base64 puro o data-URI (se tolera el prefijo y se recorta)
    const rawB64 = String(req.body?.data || '').replace(/^data:[^;]+;base64,/, '');
    if (!rawB64) return res.status(400).json({ error: 'foto_vacia', message: 'Falta el contenido de la foto (base64).' });
    let buffer: Buffer;
    try {
      buffer = Buffer.from(rawB64, 'base64');
    } catch {
      return res.status(400).json({ error: 'base64_invalido' });
    }
    if (buffer.length === 0) return res.status(400).json({ error: 'foto_vacia' });
    if (buffer.length > FOTO_MAX_BYTES) {
      return res.status(413).json({ error: 'foto_demasiado_grande', message: 'Cada foto puede ocupar como máximo 5 MB.' });
    }

    // SCRUM-382: las que YA están, con sus bytes. Se leen antes del tope a propósito: una foto
    // repetida no debe consumir plaza ni chocar con el límite.
    const yaEstan = await prisma.attachment.findMany({
      where: { merchantId: req.merchantId, entityType: 'albaran', entityId: albaran.id },
      select: { id: true, data: true },
    });

    // 🔴 IDEMPOTENTE, como firmar y como emitir: subir DOS VECES la misma foto devuelve la
    // primera en vez de crear una copia. En obra se sube dos veces con facilidad —el pulgar, la
    // barra de progreso que no se ve al sol, el «no sé si ha subido»— y la copia se quedaba para
    // siempre: ocupaba una de las diez plazas, salía repetida en el PDF y en el paquete de
    // evidencias de A7.
    //
    // Responde 200 y no 201, porque no se ha creado nada. Y SIN texto nuevo a propósito: no hace
    // falta contarle un problema a quien no lo tiene, y un mensaje nuevo sería microcopy que
    // nadie ha aprobado (regla 30).
    const duplicada = fotoYaSubida(buffer, yaEstan);
    if (duplicada !== null) {
      return res.json({ ok: true, already: true, attachmentId: duplicada, url: `/admin/attachments/${duplicada}` });
    }

    if (yaEstan.length >= FOTOS_MAX_POR_ALBARAN) {
      return res.status(409).json({ error: 'max_fotos', message: `Máximo ${FOTOS_MAX_POR_ALBARAN} fotos por albarán.` });
    }

    // Patrón MEDIA-1 (attachment.service): create + url al endpoint tenancy-safe
    const att = await prisma.attachment.create({
      data: {
        merchantId: req.merchantId,
        entityType: 'albaran',
        entityId: albaran.id,
        kind: 'photo',
        url: '',
        data: new Uint8Array(buffer),
        mime,
      },
      select: { id: true },
    });
    await prisma.attachment.update({ where: { id: att.id }, data: { url: `/admin/attachments/${att.id}` } });
    return res.status(201).json({ ok: true, attachmentId: att.id, url: `/admin/attachments/${att.id}` });
  } catch (err: any) {
    console.error('[POST /admin/albaranes/:id/fotos]', err?.message || err);
    return res.status(500).json({ error: 'internal_error' });
  }
});

// GET /admin/albaranes/:id/fotos — lista para la galería de la sección Albaranes.
router.get('/:id/fotos', async (req, res) => {
  try {
    const found = await findAlbaran(req);
    if (!found.ok) return res.status(found.status).json({ error: found.status === 400 ? 'invalid_id' : 'not_found' });
    const fotos = await prisma.attachment.findMany({
      where: { merchantId: req.merchantId, entityType: 'albaran', entityId: found.albaran.id },
      orderBy: { createdAt: 'asc' },
      select: { id: true, url: true, mime: true, createdAt: true },
    });
    return res.json(fotos);
  } catch (err: any) {
    console.error('[GET /admin/albaranes/:id/fotos]', err?.message || err);
    return res.status(500).json({ error: 'internal_error' });
  }
});

// SCRUM-126: traduce el resultado interno del servicio (ok/status) al contrato de cable
// (ok/sent) — ver src/lib/sendOutcome.ts para los 4 niveles. `status` distingue
// PRECONDICIÓN (404/409, nunca se intentó, sin `sent`) de ENVÍO INTENTADO (siempre 200).
function sendResultJson(res: import('express').Response, r: AlbaranFirmadoSendResult) {
  if (r.ok) return res.json(sendSuccessBody());
  if (r.status === 200) {
    return res.status(200).json(sendFailureBody(r.reason as SendFailureReason, { message: r.message }));
  }
  return res.status(r.status).json({ ok: false, error: r.reason, message: r.message });
}

// POST /admin/albaranes/:id/enviar-whatsapp — SCRUM-47: envía la copia FIRMADA al WhatsApp
// del cliente (plantilla `albaran_firmado_es` con el PDF en la cabecera de documento).
// MANUAL (decisión del fundador). S1: "enviar WA" es capacidad de técnico → requireActivePlan,
// SIN requireRole (coherente con /admin/quotes/:id/send-whatsapp). Solo desde 'firmado'.
// Guards completos (V0-2/J3/A3.2/J6/J7/dry-run/WA-0b): los aplica sendWhatsAppTemplate al
// recibir merchantId + log{customerId, relatedType:'albaran', relatedId}. Sin ventana 24h (SCRUM-50).
router.post('/:id/enviar-whatsapp', requireActivePlan, async (req, res) => {
  try {
    // Tenancy (regla 2): findAlbaran garantiza que el albarán es del merchant de la sesión.
    const found = await findAlbaran(req);
    if (!found.ok) return res.status(found.status).json({ error: found.status === 400 ? 'invalid_id' : 'not_found' });
    // La lógica de envío vive en el servicio (reutilizada por el auto-envío de la firma remota, SCRUM-49).
    const r = await sendAlbaranFirmadoWhatsApp(found.albaran.id);
    return sendResultJson(res, r);
  } catch (err: any) {
    console.error('[POST /admin/albaranes/:id/enviar-whatsapp]', err?.message || err);
    return res.status(500).json({ error: 'internal_error' });
  }
});

// POST /admin/albaranes/:id/enviar-para-firmar — SCRUM-49: manda al cliente el link para FIRMAR
// a distancia (plantilla albaran_para_firmar_es, botón URL → /albaran/:token). Solo desde 'emitido'.
// MANUAL. S1: "enviar WA" ✅ técnico → requireActivePlan, sin requireRole (como el de la 47).
router.post('/:id/enviar-para-firmar', requireActivePlan, async (req, res) => {
  try {
    const found = await findAlbaran(req); // tenancy (regla 2)
    if (!found.ok) return res.status(found.status).json({ error: found.status === 400 ? 'invalid_id' : 'not_found' });
    const r = await sendAlbaranParaFirmarWhatsApp(found.albaran.id);
    return sendResultJson(res, r);
  } catch (err: any) {
    console.error('[POST /admin/albaranes/:id/enviar-para-firmar]', err?.message || err);
    return res.status(500).json({ error: 'internal_error' });
  }
});

/**
 * POST /admin/albaranes/:id/facturar-parcial — SCRUM-170 (FACT-2c) · FACTURAR SOLO PARTE.
 *
 * Se factura la CANTIDAD SERVIDA que se elija de cada línea y el resto queda pendiente. El
 * estado de cobro del albarán no se guarda en ninguna columna: se DERIVA del libro
 * `AlbaranLineaFacturada` (ver `albaranFacturacion.ts`).
 *
 * MISMO CAMINO FISCAL que la recapitulativa de SCRUM-17: `emitInvoice` dentro de la transacción,
 * sellado VeriFactu FUERA y después del commit (SCRUM-173), y ningún documento fiscal en modo
 * justificante — la parcial es una factura, no un J-.
 *
 * ZONA DE DINERO: admin-only, como toda emisión (S1).
 */
router.post('/:id/facturar-parcial', requireRole('admin'), async (req, res) => {
  try {
    const found = await findAlbaran(req); // tenancy (regla 2)
    if (!found.ok) return res.status(found.status).json({ error: found.status === 400 ? 'invalid_id' : 'not_found' });
    const albaran = found.albaran;

    // Las mismas precondiciones que la consolidación, y por los mismos motivos: un parte sin
    // firmar no prueba lo servido, y uno sin precios no puede convertirse en importe.
    if (albaran.estado !== 'firmado') {
      return res.status(409).json({ error: 'albaran_no_firmado', message: `El parte ${albaran.numero} no está firmado. Solo se facturan partes firmados.` });
    }
    if (albaran.modoValoracion !== 'VALORADO') {
      return res.status(409).json({ error: 'albaran_sin_precios', message: `El parte ${albaran.numero} no lleva precios. Edítalo para añadirlos.` });
    }
    // SCRUM-1986 · también si el PARTE del que salió ya se facturó: el mismo trabajo, dos facturas.
    // Mismo código y mismo literal que «ya facturado entero»: para quien factura es el mismo hecho.
    const suParteFacturado = (await partesYaFacturados(prisma, { merchantId: req.merchantId, parteIds: [albaran.parteId] })).size > 0;
    const yaFacturado = { error: 'albaran_ya_facturado', message: `El parte ${albaran.numero} ya está facturado entero.` };
    if (albaran.invoiceId != null || suParteFacturado) return res.status(409).json(yaFacturado);

    const job = await prisma.job.findFirst({ where: { id: albaran.jobId, merchantId: req.merchantId } });
    if (!job) return res.status(404).json({ error: 'not_found' });

    const merchant = await prisma.merchant.findUnique({
      where: { id: req.merchantId },
      // SCRUM-665 · se ensancha a los siete del emisor congelado (name/legalName/address/
      // logoUrl/whatsappPhone; email y taxId ya estaban). Esta lectura alimenta getEmissionMode
      // más abajo — es camino de emisión, y el congelado sale a coste cero: el viaje ya se hacía.
      // SCRUM-1594: `llevaLibrosPorSii` lo exige `MerchantLike` cuando entre SCRUM-1585.
      select: {
        id: true, email: true, country: true, flags: true, defaultCurrency: true, taxId: true,
        name: true, legalName: true, address: true, logoUrl: true, whatsappPhone: true,
        llevaLibrosPorSii: true,
      },
    });
    if (!merchant) return res.status(404).json({ error: 'not_found' });
    // La parcial es documento FISCAL puro, igual que la recapitulativa: en modo justificante no
    // existe. Mejor no ofrecerla que emitir un J- que después no vale como factura.
    if (getEmissionMode(merchant) === 'receipt') {
      return res.status(409).json({ error: 'facturacion_no_disponible', message: 'La facturación por partes no está disponible en este modo.' });
    }

    const lineas = (Array.isArray(albaran.lineas) ? albaran.lineas : []) as any[];
    const libro = await prisma.albaranLineaFacturada.findMany({
      where: { merchantId: req.merchantId, albaranId: albaran.id },
      select: { lineaIndex: true, cantidad: true, invoiceId: true },
    });
    const pendientes = pendientePorLinea(lineas, facturadoPorLinea(libro));

    const val = validarPeticionParcial(req.body?.lineas, pendientes);
    if (!val.ok) {
      const status = (val.error === 'cantidad_excede_pendiente' || val.error === 'linea_repetida') ? 409 : 400;
      return res.status(status).json({ error: val.error, message: val.message });
    }

    const fechaTxt = new Date(albaran.fecha).toLocaleDateString('es-ES');
    // Mismo formato de concepto que la recapitulativa, más la cantidad facturada: el cliente
    // tiene que poder cuadrar la factura con su parte sin preguntar cuánto se le cobró de qué.
    const invoiceLines = val.lineas.map((l) => ({
      concept: `Albarán ${albaran.numero} (${fechaTxt}): ${l.concepto}${l.unidad ? ` — ${l.pendiente} ${l.unidad}` : ''}`,
      qty: l.pendiente, // en `validarPeticionParcial`, `pendiente` = lo que se factura AHORA
      price: l.precioUnitario,
      tax: l.tipoIva / 100,
    }));
    const bd = calcVatBreakdown(invoiceLines);
    const total = (bd.base + bd.cuota).toFixed(2);

    // SCRUM-246 · ANTES de pedir número. Si no hay nada que cobrar, no se emite y la serie
    // ni se entera: comprobarlo DESPUÉS obligaría a modificar una factura ya numerada o a
    // deshacerla, y deshacer es lo que crea el hueco que hay que justificar ante Hacienda.
    exigirLineasFacturables(invoiceLines);
    // SCRUM-771 · y que el tipo de IVA EXISTA. Mismo sitio y misma razón que la línea de
    // arriba: ANTES de pedir número, nunca después. Deriva de `invalidTipoIva`; aquí no
    // hay segunda lista de tipos. El emisor no lo comprueba, y no se toca (regla 38).
    exigirTiposDeIvaEmitibles(invoiceLines);

    // SCRUM-729 · el cliente se congela AQUÍ, fuera de la transacción: dentro estaría detrás del
    // cerrojo de serie y sería un viaje más en la sección crítica.
    const clienteCongelado = await congelarCliente(prisma, req.merchantId!, job.customerId);
    // SCRUM-665 · idem para el emisor, y a coste cero: `merchant` ya trae los siete campos.
    const emisorCongelado = congelarEmisorDesdeFicha(merchant);

    let rechazo: { error: string; message: string } = yaFacturado; // SCRUM-1986 · lo que se contesta si la tx se deshace
    const invoice = await prisma.$transaction(async (tx) => {
      const inv = await emitInvoice(tx, {
        merchantId: req.merchantId!, customerId: job.customerId, total,
        currency: merchant.defaultCurrency || 'EUR', type: 'F1',
        lines: invoiceLines,
        albaranRefs: [{ albaranId: albaran.id, numero: albaran.numero, fecha: albaran.fecha }],
        quoteId: null,
        actor: actorDeRequest(req),
        origen: 'C7-parcial', // SCRUM-347: parcial de albarán, ya no «C7» a secas
        clienteCongelado,
        emisorCongelado,
      });
      if (isReceiptNumber(inv.number)) throw new Error('facturacion_no_disponible');

      // SCRUM-1986 · el PROPIO albarán, otra vez y ya con el cerrojo de serie: entero en una recapitulativa, o por su libro. Es la
      // misma cuenta de arriba con lo que hay AHORA, así que dos parciales que caben siguen saliendo las dos.
      const ahora = await tx.albaran.findFirst({ where: { id: albaran.id, merchantId: req.merchantId }, select: { invoiceId: true } });
      if (ahora?.invoiceId != null) throw new Error(ALBARAN_FACTURADO_EN_LA_TX);
      const libroAhora = await tx.albaranLineaFacturada.findMany({
        where: { merchantId: req.merchantId, albaranId: albaran.id },
        select: { lineaIndex: true, cantidad: true, invoiceId: true },
      });
      const cabe = validarPeticionParcial(req.body?.lineas, pendientePorLinea(lineas, facturadoPorLinea(libroAhora)));
      if (!cabe.ok) {
        rechazo = { error: cabe.error, message: cabe.message };
        throw new Error(ALBARAN_FACTURADO_EN_LA_TX);
      }

      // SCRUM-1986 · el parte, otra vez y DESPUÉS de emitir: `emitInvoice` espera al cerrojo de serie del
      // comercio, así que si el parte se facturaba a la vez y confirmó antes, aquí ya se ve. La
      // transacción deshace esta factura y su número.
      const parteEntreMedias = await partesYaFacturados(tx, { merchantId: req.merchantId!, parteIds: [albaran.parteId] });
      if (parteEntreMedias.size > 0) throw new Error(PARTE_FACTURADO_EN_LA_TX);

      // El libro se escribe DENTRO de la misma transacción que la factura: si algo falla, no
      // queda ni factura sin apunte ni apunte sin factura. Es lo que sostiene la derivación.
      await tx.albaranLineaFacturada.createMany({
        data: val.lineas.map((l) => ({
          merchantId: req.merchantId!, albaranId: albaran.id,
          lineaIndex: l.index, invoiceId: inv.id, cantidad: l.pendiente,
        })),
      });
      return inv;
    }).catch((e: any) => {
      if (e?.message === PARTE_FACTURADO_EN_LA_TX || e?.message === ALBARAN_FACTURADO_EN_LA_TX) return null; // SCRUM-1986
      throw e;
    });
    if (!invoice) return res.status(409).json(rechazo);

    // Sellado FUERA de la transacción (SCRUM-173): dentro, las facturas de un lote no se ven
    // entre sí y todas encadenarían al mismo registro anterior. Un fallo aquí NO revierte la
    // emisión —deshacer una factura va contra la regla 29—: se dice en la respuesta.
    // SCRUM-205: el sellado pasa por el punto ÚNICO, después del commit. No lanza: si falla,
    // la factura se queda `pendiente_de_sellado` —donde nació— y en ese estado no produce PDF
    // ni QR (SCRUM-206). Antes esto era un catch que solo escribía en el log.
    const sellada = (await sellarTrasEmision(invoice, merchant, prisma)).estado === SELLADO_HECHO;

    const libroTras = await prisma.albaranLineaFacturada.findMany({
      where: { merchantId: req.merchantId, albaranId: albaran.id },
      select: { lineaIndex: true, cantidad: true, invoiceId: true },
    });
    const facturadoTras = facturadoPorLinea(libroTras);

    return res.status(201).json({
      ok: true,
      factura: { id: invoice.id, number: invoice.number, total: invoice.total.toString(), currency: invoice.currency },
      // SCRUM-372: el MISMO derivado que la línea 575. Un dato, un nombre.
      estadoFacturacion: estadoCobroAlbaran(lineas, facturadoTras),
      pendientes: pendientePorLinea(lineas, facturadoTras),
      veriFactu: sellada,
      ...(sellada ? {} : { message: 'Se emitió la factura, pero falló su registro VeriFactu. Revísalo antes de entregarla.' }),
    });
  } catch (err: any) {
    // SCRUM-246: no hay nada que cobrar. No se ha emitido NI consumido número, así que el
    // profesional arregla el presupuesto y vuelve — la serie sigue intacta.
    if (esErrorSinLineas(err)) {
      return res.status(409).json({ error: ERROR_SIN_LINEAS, message: COPY_ADMIN_SIN_LINEAS });
    }
    // SCRUM-2018 · una línea con un gasto ya facturado: tampoco se ha emitido ni consumido número.
    if (esErrorGastoYaFacturado(err)) {
      return res.status(409).json({ error: ERROR_GASTO_YA_FACTURADO, gastoIds: err.gastoIds });
    }
    if (err?.message === 'facturacion_no_disponible') {
      return res.status(409).json({ error: 'facturacion_no_disponible', message: 'La facturación por partes no está disponible en este modo.' });
    }
    if (esCerrojoSaturado(err)) return res.status(ESTADO_CERROJO_SATURADO).json(cuerpoCerrojoSaturado());
    console.error('[POST /admin/albaranes/:id/facturar-parcial]', err?.message || err);
    return res.status(500).json({ error: 'internal_error' });
  }
});

/**
 * SCRUM-290 · el marcador de los textos de esta ruta que SIGUEN sin aprobar.
 *
 * ⚠️ DECÍA «TODO texto de esta ruta está SIN APROBAR» Y YA NO ES CIERTO. SCRUM-895 firmó dos el
 * 17-sep-2026 (comentario 15699) y los escribió en su sitio: `albaran_no_firmado` y
 * `albaran_ya_facturado`. Quedan estos cuatro usos, y NO todos por el mismo motivo:
 *
 *   · `facturacion_no_disponible` (las dos, ésta y la de `facturar-parcial`) — PARADO por lo que
 *     el texto NOMBRA, no por cómo está escrito: el justificante está retirado (SCRUM-825 /
 *     SCRUM-612) y lo que se emite en su lugar no tiene nombre todavía. El motivo largo está
 *     pegado a su `return`.
 *   · el mensaje de la respuesta de conversión y el de la sellada/adicional — siguen bajo la
 *     pregunta 25 del asesor.
 *
 * Regla 30, y aquí con una capa más: estos mensajes le dicen a un profesional **qué puede y qué no
 * puede cobrarle a su cliente**. Un texto legal mal escrito no es feo, es peligroso. La procedencia
 * de la aprobación que falta está en `docs/legal/PREGUNTAS_ASESOR.md` §G (preguntas 25-28); la 25
 * es la bloqueante — y el fundador aceptó en el 15699 que **NO alcanza** a los dos que se firmaron,
 * porque dicen el ESTADO DEL DOCUMENTO, no qué se le puede cobrar al cliente.
 *
 * El marcador es feo A PROPÓSITO: un texto provisional que se lee bien se queda para siempre, y un
 * relleno que se pinta es peor que un hueco porque parece intencionado.
 */
const MICROCOPY_PENDIENTE_290 = '[PENDIENTE microcopy oficial]';

/**
 * SCRUM-887 · ✅ TEXTO OFICIAL — aprobado por el orquestador por delegación del fundador, SCRUM-887
 * comentario 15675 (17-sep-2026). Aprobación en `docs/microcopy/2026-09-17-SCRUM-887-albaran-con-descuento-global.md`.
 * «Cobra el resto» es el nombre de la acción que factura en el Trabajo (`jobNextAction.js`).
 */
const COPY_ALBARAN_CON_DESCUENTO_GLOBAL =
  'Este albarán no se puede facturar: su presupuesto lleva un descuento global, que no se reparte entre albaranes. Cobra el resto desde el Trabajo.';

/**
 * POST /admin/albaranes/:id/convertir-en-factura — SCRUM-290 (A0.4)
 *
 * CANTIDADES DEL ALBARÁN · PRECIOS DEL PRESUPUESTO FIRMADO. El criterio no vive aquí: vive en
 * `albaranAFactura.ts`, en funciones puras, para poder probarlo sin levantar la app. Esta ruta
 * consulta, decide con lo que aquél dice, y emite.
 *
 * ⚠️ ES UN LLAMADOR DE `emitInvoice`, NO UNA VÍA DE EMISIÓN NUEVA (regla 38). Nada de
 * `invoicing/` se ha tocado: `EmitInvoiceInput` ya aceptaba `lines`, `albaranRefs`, `quoteId`,
 * `total` y `actor`.
 *
 * ── EN QUÉ SE DIFERENCIA DE `facturar-parcial` ─────────────────────────────────────────────
 * Aquélla exige `VALORADO` y saca los precios del PROPIO ALBARÁN. **Ésta es para el albarán
 * NORMAL** —`SIN_VALORAR`, el valor por defecto y la decisión viva del 2-ago: el parte no lleva
 * precios para no obligar a teclear en obra—. Hasta hoy ese albarán no se podía facturar de
 * ninguna manera. No se solapan.
 *
 * ── LO QUE NO SE FACTURA SALE EN LA RESPUESTA, NOMBRADO ────────────────────────────────────
 * Lo añadido en obra no entra en la factura: dispara un PRESUPUESTO ADICIONAL que se firma. Se
 * devuelve en `paraAdicional` con su motivo para que la pantalla lo ofrezca. Descartarlo en
 * silencio en un documento que alguien firma es SCRUM-271.
 */
router.post('/:id/convertir-en-factura', requireRole('admin'), async (req, res) => {
  try {
    const found = await findAlbaran(req); // tenancy (regla 2)
    if (!found.ok) return res.status(found.status).json({ error: found.status === 400 ? 'invalid_id' : 'not_found' });
    const albaran = found.albaran;

    // Solo FIRMADO: un parte sin firmar no prueba lo servido, y facturar lo no probado es
    // exactamente lo que esta pantalla existe para evitar.
    if (albaran.estado !== 'firmado') {
      // SCRUM-895 · APROBADO por el fundador el 17-sep-2026 (comentario 15699). LITERAL.
      // La segunda frase es la que hace el trabajo: sin ella, «no está firmado» se lee como que el
      // sistema perdió la firma, y el profesional se pone a buscar una avería que no existe.
      return res.status(409).json({
        error: 'albaran_no_firmado',
        message: 'Este parte todavía no está firmado. Solo se factura lo que el cliente ha firmado.',
      });
    }
    // SCRUM-1986 · también si el PARTE del que salió ya se facturó (por `POST /admin/partes/:id/facturar`):
    // medido en banco, se emitía una segunda factura del mismo trabajo. Mismo código y mismo literal.
    const suParteFacturado = (await partesYaFacturados(prisma, { merchantId: req.merchantId, parteIds: [albaran.parteId] })).size > 0;
    // SCRUM-895 · APROBADO por el fundador el 17-sep-2026 (comentario 15699). LITERAL.
    const yaFacturado = { error: 'albaran_ya_facturado', message: 'Este parte ya está facturado entero.' };
    if (albaran.invoiceId != null || suParteFacturado) return res.status(409).json(yaFacturado);

    const job = await prisma.job.findFirst({
      where: { id: albaran.jobId, merchantId: req.merchantId },
      select: { id: true, customerId: true, quoteId: true },
    });
    if (!job) return res.status(404).json({ error: 'not_found' });

    const merchant = await prisma.merchant.findUnique({
      where: { id: req.merchantId },
      // SCRUM-665 · idem que `facturar-parcial`: se ensancha a los siete del emisor congelado.
      // SCRUM-1594: `llevaLibrosPorSii` lo exige `MerchantLike` cuando entre SCRUM-1585.
      select: {
        id: true, email: true, country: true, flags: true, defaultCurrency: true, taxId: true,
        name: true, legalName: true, address: true, logoUrl: true, whatsappPhone: true,
        llevaLibrosPorSii: true,
        iban: true, clabe: true, bizumPhone: true, connectStatus: true, stripeAccountId: true, // SCRUM-1805: los de `ComercioParaFormasDePago` que faltaban
      },
    });
    if (!merchant) return res.status(404).json({ error: 'not_found' });
    // Documento FISCAL puro, igual que la parcial y la recapitulativa: en modo justificante no
    // existe. Mejor no ofrecerla que emitir un J- que después no vale como factura (reglas 24/26).
    if (getEmissionMode(merchant) === 'receipt') {
      // 🔴 SCRUM-895 · ESTE MARCADOR SE QUEDA A PROPÓSITO, Y NO ES UN OLVIDO.
      //
      // Se propuso «Este documento es una factura, y en tu modo actual emites justificantes de
      // cobro.» y el fundador lo PARÓ el 17-sep-2026 (comentario 15699) — no por la redacción,
      // sino por lo que nombra: **el justificante está RETIRADO** (SCRUM-825 y el expediente de
      // enmienda SCRUM-612, 8-sep-2026: «solo habrá presupuestos, albaranes, partes y facturas.
      // No es un renombrado: es retirar un tipo de documento»).
      //
      // Aprobarlo habría metido en el producto, por escrito y de cara al profesional, el nombre de
      // un documento que ya no existe — y en un mensaje de error, que es lo que la gente lee con
      // atención. Lo que falta no es redactar mejor: es un DATO que hoy no existe. Con la
      // facturación ES apagada ese merchant emite algo, y ese algo no tiene nombre nuevo todavía.
      //
      // 🔒 NO SE «ARREGLA DE PASO». El día que la retirada del justificante tenga sustituto, la
      // frase se escribe sola y este marcador cae con ella. Hasta entonces vale más un marcador
      // feo que no miente que una frase correcta que nombra algo retirado.
      // Lo vigila `tests/scrum895b-literales-firmados.test.mjs`, que exige que siga aquí.
      return res.status(409).json({ error: 'facturacion_no_disponible', message: MICROCOPY_PENDIENTE_290 });
    }

    // EL PRESUPUESTO FIRMADO, que es de donde salen los precios. Filtra por merchant (regla 2):
    // sin eso se cobrarían los precios del presupuesto de OTRO profesional.
    const quote = job.quoteId
      ? await prisma.quote.findFirst({
          where: { id: job.quoteId, merchantId: req.merchantId },
          select: { id: true, quoteNumber: true, lines: true, discountGlobalAmount: true, payMethods: true }, // SCRUM-887 · SCRUM-1805
        })
      : null;

    // SCRUM-887 · CON DESCUENTO GLOBAL, EL ALBARÁN NO SE CONVIERTE. Un parte factura una PARTE del
    // presupuesto, y llevarse «una parte» del global es un reparto: justo lo que la decisión
    // excluye. A precio bruto tampoco, que sería volver a cobrar más de lo firmado. Se rechaza
    // AQUÍ, antes de leer el libro y de pedir número: una factura emitida no se corrige (regla 29).
    if (quote && tieneDescuentoGlobal(quote)) {
      return res.status(409).json({ error: 'albaran_con_descuento_global', message: COPY_ALBARAN_CON_DESCUENTO_GLOBAL });
    }

    // Lo ya facturado se acumula sobre TODOS los albaranes del Trabajo, no solo sobre éste: dos
    // partes distintos pueden entregar la misma línea del presupuesto por fases.
    const lineasAlbaran = (Array.isArray(albaran.lineas) ? albaran.lineas : []) as any[];
    // SCRUM-1986 · se hace DOS veces, aquí y dentro de la transacción: es la misma cuenta, no dos.
    const casarConLoFacturado = async (db: Pick<typeof prisma, 'albaran' | 'albaranLineaFacturada'>) => {
      const albaranesDelJob = await db.albaran.findMany({
        where: { merchantId: req.merchantId, jobId: job.id },
        select: { id: true, lineas: true, invoiceId: true },
      });
      const libro = albaranesDelJob.length === 0 ? [] : await db.albaranLineaFacturada.findMany({
        where: { merchantId: req.merchantId, albaranId: { in: albaranesDelJob.map((a) => a.id) } },
        select: { albaranId: true, lineaIndex: true, cantidad: true },
      });
      return {
        casacion: casarLineas(
          lineasAlbaran,
          // SCRUM-887 · el precio firmado es el de DESPUÉS del dto de línea.
          (quote ? lineasParaFacturar(quote) : []) as any[],
          yaFacturadoPorLineaDePresupuesto(albaranesDelJob as any, libro as any),
        ),
        enRecapitulativa: albaranesDelJob.some((a) => a.id === albaran.id && a.invoiceId != null),
        apuntesPropios: libro.filter((l) => l.albaranId === albaran.id).length,
      };
    };
    const { casacion, apuntesPropios } = await casarConLoFacturado(prisma);

    // EL SUELO. Si el casador no encontró nada, NO se emite. Una factura con cero líneas es un
    // documento fiscal que no dice nada, y una factura emitida no se edita ni se borra (regla 29).
    const motivos = motivosParaNoEmitir(casacion, !!quote);
    if (motivos.length) {
      return res.status(409).json({
        error: 'albaran_no_convertible',
        motivos,                       // en claro: son DIAGNÓSTICO, no microcopy de pantalla
        message: MICROCOPY_PENDIENTE_290,
        paraAdicional: casacion.paraAdicional,
      });
    }

    const fechaTxt = new Date(albaran.fecha).toLocaleDateString('es-ES');
    // Mismo formato de concepto que la parcial y la recapitulativa: el cliente tiene que poder
    // cuadrar la factura con su parte sin preguntar cuánto se le cobró de qué.
    const facturables = casacion.facturables;
    const invoiceLines = lineasParaFactura(facturables).map((l, i) => ({
      ...l,
      concept: `Albarán ${albaran.numero} (${fechaTxt}): ${l.concept} — ${facturables[i].cantidad}`,
    }));
    // ═══════════════════════════════════════════════════════════════════════════════════
    // 🔴 SCRUM-624 · EL TOTAL DE LA FACTURA SALE DE LA CANÓNICA, NO DE LA CONVENCIÓN DEL ALBARÁN
    //
    // Aquí ponía `totalDeFacturables(facturables)`, que redondea el céntimo POR LÍNEA. Medido:
    // sobre 3 líneas de 9,99 al 21 % daba **36,27** mientras el desglose de la misma factura da
    // base 29,97 + cuota 6,29 = **36,26**. O sea, una factura cuyo `ImporteTotal` NO se puede
    // reconstruir sumando su propio desglose.
    //
    // 🔒 Eso no es «otro redondeo»: es un registro que se contradice a sí mismo, y el sistema que
    // lo recibe lo RECHAZA — validación VeriFactu **1210** (`ImporteTotal` ≠ Σ(base + cuota + RE)).
    // El desglose viaja a dos decimales por base y por cuota porque así lo exige el registro; si
    // el total no sale de ESE mismo desglose, no hay aritmética que los reconcilie después.
    //
    // ⚠️ NO SE APOYA NADA en el margen de ±10 € del PDF de la AEAT: `SEMAFORO_CALIBRACION.md`
    // §8.1 dice que dónde está la frontera entre el rechazo (1210) y la aceptación (2005) **es
    // una inferencia, no está escrito en ninguna de las dos fuentes**. Lo que se afirma aquí es
    // sólo COHERENCIA INTERNA —el total reconstruible desde su desglose—, que es aritmética
    // contra la estructura del registro y no interpretación de la norma. La confirmación fiscal
    // va a la asesoría (SCRUM-619 y 623). Decisión del fundador, 4-sep-2026.
    //
    // 🔴 Y LA CONVENCIÓN POR LÍNEA NO SE DEROGA: sigue viva y gobierna el ALBARÁN
    // (`albaranAFactura.ts:274-278`, `albaran.service.ts:191`). Un albarán no es un registro
    // fiscal y sus líneas tienen que sumar A LA VISTA. Lo que estaba mal no era la convención:
    // era que CRUZABA LA FRONTERA al convertirse en factura. Lo que se arregla es la frontera.
    //
    // ⚠️ Se calcula sobre `invoiceLines` —las que se GUARDAN— y no sobre `facturables`: así el
    // total, el desglose y la cuota de la huella VeriFactu (`calcVatCuotaTotal`, que es
    // `calcVatBreakdown`) salen del MISMO cálculo sobre los MISMOS datos. Que cuadren por
    // construcción, no por casualidad.
    // ═══════════════════════════════════════════════════════════════════════════════════
    const bd = calcVatBreakdown(invoiceLines);
    const total = (bd.base + bd.cuota).toFixed(2);

    // SCRUM-246 · ANTES de pedir número: si no hay nada que cobrar, la serie ni se entera.
    // Comprobarlo después obligaría a deshacer una factura ya numerada, y deshacer es lo que crea
    // el hueco que hay que justificar ante Hacienda.
    exigirLineasFacturables(invoiceLines);
    // SCRUM-771 · y que el tipo de IVA EXISTA. Mismo sitio y misma razón que la línea de
    // arriba: ANTES de pedir número, nunca después. Deriva de `invalidTipoIva`; aquí no
    // hay segunda lista de tipos. El emisor no lo comprueba, y no se toca (regla 38).
    exigirTiposDeIvaEmitibles(invoiceLines);

    // SCRUM-729 · idem: el congelado va FUERA de la transacción, antes del cerrojo.
    const clienteCongelado = await congelarCliente(prisma, req.merchantId!, job.customerId);
    // SCRUM-665 · idem para el emisor, a coste cero: `merchant` ya trae los siete campos.
    const emisorCongelado = congelarEmisorDesdeFicha(merchant);

    let rechazo: { error: string; message: string } = yaFacturado; // SCRUM-1986 · lo que se contesta si la tx se deshace
    const invoice = await prisma.$transaction(async (tx) => {
      const inv = await emitInvoice(tx, {
        merchantId: req.merchantId!, customerId: job.customerId, total,
        currency: merchant.defaultCurrency || 'EUR', type: 'F1',
        lines: invoiceLines,
        albaranRefs: [{ albaranId: albaran.id, numero: albaran.numero, fecha: albaran.fecha }],
        // A DIFERENCIA de la parcial, aquí SÍ va el presupuesto: es de donde salen los precios, y
        // es lo que permite auditar después que se cobró lo que el cliente firmó.
        quoteId: quote!.id,
        actor: actorDeRequest(req),
        origen: 'C7-albaran', // SCRUM-347: albarán → factura (A0.4)
        clienteCongelado,
        emisorCongelado,
        payMethods: formasDePagoACongelar({ presupuesto: quote, merchant, importe: Number(total), moneda: merchant.defaultCurrency || 'EUR' }) ?? undefined, // SCRUM-1805 (c.22404, c.22429)
      });
      if (isReceiptNumber(inv.number)) throw new Error('facturacion_no_disponible');

      // SCRUM-1986 · el PROPIO albarán, otra vez y ya con el cerrojo de serie. Si lo que tocaría facturar AHORA no es lo que se ha
      // puesto en la factura, no sale: entero ya facturado, o cambiado y hay que volver a mirarlo.
      const ahora = await casarConLoFacturado(tx);
      const mismoReparto = JSON.stringify(ahora.casacion.facturables) === JSON.stringify(facturables);
      if (ahora.enRecapitulativa || ahora.apuntesPropios !== apuntesPropios || !mismoReparto) {
        const quedaAlgo = !ahora.enRecapitulativa && (ahora.apuntesPropios === apuntesPropios || ahora.casacion.facturables.length > 0);
        if (quedaAlgo) rechazo = CONSOLIDACION_CONCURRENTE;
        throw new Error(ALBARAN_FACTURADO_EN_LA_TX);
      }

      // SCRUM-1986 · el parte, otra vez y DESPUÉS de emitir: `emitInvoice` espera al cerrojo de serie del
      // comercio, así que si el parte se facturaba a la vez y confirmó antes, aquí ya se ve. La
      // transacción deshace esta factura y su número.
      const parteEntreMedias = await partesYaFacturados(tx, { merchantId: req.merchantId!, parteIds: [albaran.parteId] });
      if (parteEntreMedias.size > 0) throw new Error(PARTE_FACTURADO_EN_LA_TX);

      // El libro, DENTRO de la misma transacción que la factura: si algo falla no queda ni
      // factura sin apunte ni apunte sin factura. Es lo que sostiene el acumulado por fases.
      await tx.albaranLineaFacturada.createMany({
        data: facturables.map((l) => ({
          merchantId: req.merchantId!, albaranId: albaran.id,
          lineaIndex: l.lineaIndex, invoiceId: inv.id, cantidad: l.cantidad,
        })),
      });
      return inv;
    }).catch((e: any) => {
      if (e?.message === PARTE_FACTURADO_EN_LA_TX || e?.message === ALBARAN_FACTURADO_EN_LA_TX) return null; // SCRUM-1986
      throw e;
    });
    if (!invoice) return res.status(409).json(rechazo);

    // Sellado FUERA de la transacción (SCRUM-173/205): dentro, las facturas de un lote no se ven
    // entre sí. Un fallo aquí NO revierte la emisión —deshacer va contra la regla 29—: se dice.
    const sellada = (await sellarTrasEmision(invoice, merchant, prisma)).estado === SELLADO_HECHO;

    // ── EL PRESUPUESTO ADICIONAL ───────────────────────────────────────────────────────────
    //
    // Lo añadido en obra no se factura: se convierte en un adicional que el cliente firma. Se crea
    // **enganchado al Trabajo** (`Quote.jobId`), que es el camino de SCRUM-195 — aceptarlo NO crea
    // un segundo Trabajo porque `ensureJobForQuote` pregunta primero por `Quote.jobId`.
    //
    // ⚠️ FUERA de la transacción de la factura, y por el mismo motivo que el sellado: si esto
    // falla, la factura ya emitida **no se revierte** (regla 29). Se dice en la respuesta.
    //
    // ⚠️ NACE EN `draft` Y NO SE MANDA SOLO. Sus líneas van sin precio —es trabajo nuevo, no hay
    // referencia firmada de la que sacarlo— así que el profesional tiene que ponerles importe
    // antes de enviarlo. Mandar al cliente un documento a 0 € para que lo firme sería pedirle que
    // firme la nada.
    const lineasAdicional = lineasParaAdicional(casacion.paraAdicional);
    let adicional: { id: number; quoteNumber: number | null } | null = null;
    let falloAdicional = false;
    if (lineasAdicional.length > 0) {
      try {
        adicional = await prisma.$transaction(async (tx) => {
          // SCRUM-592 · la fila guarda la SECUENCIA; el texto `P260001` se deriva al pintarlo.
          const { seq: quoteNumber, year: seriesYear } = await allocateQuoteNumber(tx, req.merchantId!);
          const creado = await tx.quote.create({
            data: {
              merchantId: req.merchantId!, customerId: job.customerId, quoteNumber, seriesYear,
              status: 'draft',
              total: '0.00',
              currency: merchant.defaultCurrency || 'EUR',
              lines: lineasAdicional as any,
              jobId: job.id, // SCRUM-195: con valor = ADICIONAL sobre este Trabajo
            },
            select: { id: true, quoteNumber: true },
          });
          return creado;
        });
      } catch (e: any) {
        // No se relanza: la factura ya está emitida y deshacerla va contra la regla 29. Se avisa.
        falloAdicional = true;
        console.error('[POST /admin/albaranes/:id/convertir-en-factura] adicional', e?.message || e);
      }
    }

    return res.status(201).json({
      ok: true,
      factura: { id: invoice.id, number: invoice.number, total: invoice.total.toString(), currency: invoice.currency },
      // LO QUE NO SE FACTURÓ, nombrado y con su motivo. Nada desaparece sin decirlo (SCRUM-271).
      paraAdicional: casacion.paraAdicional,
      // El adicional creado, o `null` si no había nada fuera de presupuesto. `null` NO es un fallo:
      // es que no hacía falta. El fallo se dice aparte, para que no se confundan.
      adicional,
      adicionalFallido: falloAdicional,
      veriFactu: sellada,
      ...(sellada && !falloAdicional ? {} : { message: MICROCOPY_PENDIENTE_290 }),
    });
  } catch (err: any) {
    if (esErrorSinLineas(err)) {
      return res.status(409).json({ error: ERROR_SIN_LINEAS, message: COPY_ADMIN_SIN_LINEAS });
    }
    // SCRUM-2018 · una línea con un gasto ya facturado: tampoco se ha emitido ni consumido número.
    if (esErrorGastoYaFacturado(err)) {
      return res.status(409).json({ error: ERROR_GASTO_YA_FACTURADO, gastoIds: err.gastoIds });
    }
    if (err?.message === 'facturacion_no_disponible') {
      return res.status(409).json({ error: 'facturacion_no_disponible', message: MICROCOPY_PENDIENTE_290 });
    }
    if (esCerrojoSaturado(err)) return res.status(ESTADO_CERROJO_SATURADO).json(cuerpoCerrojoSaturado());
    console.error('[POST /admin/albaranes/:id/convertir-en-factura]', err?.message || err);
    return res.status(500).json({ error: 'internal_error' });
  }
});

export default router;
