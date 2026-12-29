// src/modules/maintenance/app/routes/maintenance.routes.ts — MANT-1 (A15.1)
// Alta del plan desde el toggle del presupuesto aceptado + cancelación.
// SCRUM-2198e: las listas de comprobación de las revisiones, bajo `/listas` (de serie, copia de la empresa y edición).
// SCRUM-2198f: instalaciones, detectores, planes de revisión y lo que vence.
// Todo tras flag MAINTENANCE_ENABLED (merchant opt-in, OFF): sin flag → 404.
import { cabeEnColumnaInt, INT_COLUMNA_MAX } from '../../../../core/validation/enteroDeColumna'; // SCRUM-1379
import { Router, type Request, type RequestHandler, type Response } from 'express';
import { Prisma } from '@prisma/client';
import { z } from 'zod';
import { prisma } from '../../../../core/db/prisma';
import { isFlagEnabled } from '../../../../core/flags';
import { addMonths } from '../../domain/maintenance.service';
import { itemsDeFabrica, PLANTILLAS_DE_ALARMA, validarItems, type PuntoDeLista } from '../../../jobs/domain/listasDeAlarmas'; // SCRUM-2198e
import { equipoCreateSchema } from '../../../system/customerAdmin'; // SCRUM-2198f
import { diaExiste, diaNaturalEn } from '../../../../core/zonaDelMerchant';
import {
  aFecha, agendaDeRevisiones, COLUMNAS_DE_PLAN, instalacionesConNombres, planParaFuera, SOLO_REVISIONES, sumarMeses,
  venceElDia, visitasAbiertas, zonaDeLaEmpresa,
} from '../../domain/agendaRevisiones';
import { buscarCuotas, buscarRevisiones, ESTADO, listaDeInstalaciones, ORDEN, VISITA } from '../../domain/filtrosDeMantenimiento'; // SCRUM-2198o
import { ESTADO_DE_CUOTA } from '../../domain/cuotasPorFacturar'; // SCRUM-2198ar
import { sinTildes } from '../../../../core/texto/sinTildes';
import { escribirAsignados, normalizarAsignados, principalDe, type ClienteDeAsignacion } from '../../../jobs/domain/asignacionDeTrabajo'; // SCRUM-2198h
import { normalizarJobDireccion } from '../../../jobs/domain/jobDireccion';
import { recordAudit } from '../../../system/audit.service';
import { invalidTipoIva } from '../../../../core/validation/fiscalInput'; // SCRUM-2198ap
import { cuotaSchema, guardarCuota, leerCuota, quitarCuota } from '../../domain/cuotaDeInstalacion'; // SCRUM-2198ak
import { apuntarDeFuera, COMO, deshacerDeFuera, historialDelPlan, type QuienLaHizo } from '../../domain/revisionDeFuera'; // SCRUM-2198am
import { claveDeEnvioValida } from '../../../jobs/domain/parteTramos';
import { cerrarPeriodo, CIERRES, conLaCuotaSujeta, leerPeriodos } from '../../domain/periodosDeCuota'; // SCRUM-2198an
import { emitirPeriodo, loQueTocaFacturar, verPeriodos } from '../../../invoicing/domain/facturaDeLaCuota'; // SCRUM-2198an
import { conHistorial } from '../../domain/borrarRevisiones'; // SCRUM-2198as
import { fichaDeInstalaciones, quienEsCadaFila } from '../../domain/leerInstalaciones'; // SCRUM-2198m
import { cotejar, deshacer, importar, lotesDeImportacion, previaDeDeshacer } from '../../domain/importarInstalaciones';
import { leerListaTraida, ListaIlegible } from '../../domain/abrirArchivoDeLista'; // SCRUM-2198av
import { ESTADO_CERROJO_SATURADO, esCerrojoSaturado } from '../../../invoicing/domain/cerrojoSaturado';
import { prepararImportacion } from '../../../system/domain/importadorCatalogo/peticion';
import { loteValido } from '../../../system/domain/borradoEnBloque';
import { requireRole } from '../../../../core/http/authMiddleware'; // A12.4 (S1: default admin-only)

const router = Router();

async function maintenanceEnabled(merchantId: number): Promise<boolean> {
  const merchant = await prisma.merchant.findUnique({
    where: { id: merchantId },
    select: { id: true, country: true, flags: true },
  });
  return !!merchant && isFlagEnabled('MAINTENANCE_ENABLED', { merchant });
}

const createSchema = z.object({
  // SCRUM-1379 · con techo: un id que no cabe en la columna es un 400 aquí, no un 500 en la base.
  customerId: z.number().int().positive().max(INT_COLUMNA_MAX),
  quoteId: z.number().int().positive().max(INT_COLUMNA_MAX).nullable().optional(),
  title: z.string().trim().min(1).max(120),
  intervalMonths: z.number().int().min(1).max(60),
});

// POST /admin/maintenance — crear el recordatorio (toggle al aceptar)
router.post('/', requireRole('admin'), async (req, res) => {
  try {
    if (!(await maintenanceEnabled(req.merchantId))) {
      return res.status(404).json({ error: 'not_found' });
    }
    const parsed = createSchema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({ error: 'validation_error', details: parsed.error.flatten() });
    }
    const { customerId, quoteId, title, intervalMonths } = parsed.data;

    const customer = await prisma.customer.findFirst({
      where: { id: customerId, merchantId: req.merchantId },
      select: { id: true },
    });
    if (!customer) return res.status(404).json({ error: 'customer_not_found' });
    if (quoteId) {
      const quote = await prisma.quote.findFirst({
        where: { id: quoteId, merchantId: req.merchantId },
        select: { id: true },
      });
      if (!quote) return res.status(404).json({ error: 'quote_not_found' });
      // Idempotencia suave: un plan ACTIVO por presupuesto es suficiente
      const existing = await prisma.maintenancePlan.findFirst({
        where: { merchantId: req.merchantId, quoteId, active: true },
      });
      if (existing) return res.status(200).json(serialize(existing));
    }

    const plan = await prisma.maintenancePlan.create({
      data: {
        merchantId: req.merchantId,
        customerId,
        quoteId: quoteId ?? null,
        title,
        intervalMonths,
        nextDueAt: addMonths(new Date(), intervalMonths),
      },
    });
    return res.status(201).json(serialize(plan));
  } catch (err) {
    console.error('[POST /admin/maintenance]', err);
    return res.status(500).json({ error: 'internal_error' });
  }
});

// DELETE /admin/maintenance/:id — cancelar (active=false; nunca borrado físico)
router.delete('/:id', requireRole('admin'), async (req, res) => {
  try {
    if (!(await maintenanceEnabled(req.merchantId))) {
      return res.status(404).json({ error: 'not_found' });
    }
    const id = Number(req.params.id);
    if (!cabeEnColumnaInt(id)) return res.status(400).json({ error: 'invalid_id' });
    const plan = await prisma.maintenancePlan.findFirst({
      where: { id, merchantId: req.merchantId },
    });
    if (!plan) return res.status(404).json({ error: 'not_found' });
    const updated = await prisma.maintenancePlan.update({
      where: { id: plan.id },
      data: { active: false },
    });
    return res.json(serialize(updated));
  } catch (err) {
    console.error('[DELETE /admin/maintenance/:id]', err);
    return res.status(500).json({ error: 'internal_error' });
  }
});

// ── SCRUM-2198e · LAS LISTAS DE COMPROBACIÓN ─────────────────────────────────────────────────────────
//
// Las de serie viven en código y no se tocan; la empresa trabaja con SU copia (`MaintenanceChecklist`). Un parte se
// lleva su propia copia de los puntos, así que editar aquí no alcanza a ninguna revisión ya hecha.

/**
 * Va ANTES que el rol: con el interruptor apagado la ruta no existe para nadie. Detrás, el operario recibiría un 403
 * que le dice que ahí hay algo.
 */
const soloConMantenimientos: RequestHandler = async (req, res, next) => {
  try {
    if (await maintenanceEnabled(req.merchantId)) return next();
    return res.status(404).json({ error: 'not_found' });
  } catch (err) {
    console.error('[/admin/maintenance]', err);
    return res.status(500).json({ error: 'internal_error' });
  }
};

/** Espacio propio de `pg_advisory_xact_lock` (1748-1757 están cogidos). */
const COPIA_DE_LISTA_LOCK_NS = 1758;

const COLUMNAS_DE_LISTA = {
  id: true, name: true, equipmentType: true, intervalMonths: true, maxIntervalMonths: true,
  standardRef: true, standardDate: true, version: true, items: true, updatedAt: true,
} as const;
type FilaDeLista = Prisma.MaintenanceChecklistGetPayload<{ select: typeof COLUMNAS_DE_LISTA }>;
/** La fecha de la norma es un DÍA: con hora, un navegador al oeste de Greenwich pintaría el anterior. */
const serializeLista = (l: FilaDeLista) => ({ ...l, standardDate: l.standardDate?.toISOString().slice(0, 10) ?? null });

const deSerie = PLANTILLAS_DE_ALARMA.map((p) => ({
  clave: p.clave,
  name: p.nombre,
  intervalMonths: p.intervaloMeses,
  maxIntervalMonths: p.maximoMeses,
  standardRef: p.norma,
  standardDate: p.fechaDelTexto,
  items: itemsDeFabrica(p),
}));

const copiaSchema = z.strictObject({ clave: z.string() });
const meses = z.number().int().min(1).max(60); // los de `createSchema`
const editarListaSchema = z.strictObject({
  // La versión que se tenía delante: si otro guardó entre medias, se dice y no se pisa.
  version: z.number().int().positive().max(INT_COLUMNA_MAX),
  name: z.string().trim().min(1).max(120).optional(),
  intervalMonths: meses.optional(),
  maxIntervalMonths: meses.nullable().optional(),
  items: z.unknown().optional(),
}).refine((b) => Object.keys(b).length > 1, { message: 'nada_que_cambiar' });

/**
 * SCRUM-2198au · Cuántas instalaciones usan cada lista, y cuántas de ellas en pausa. Una en pausa también la usa: se reanuda con un
 * botón y su próxima visita sale de ahí. Hay un plan por instalación y lista. El que se conserva de una instalación borrada (2198as) ya no
 * cuelga de ninguna: no cuenta.
 */
async function usoDeListas(db: Pick<Prisma.TransactionClient, 'maintenancePlan'>, merchantId: number, ids: number[]) {
  const planes = await db.maintenancePlan.findMany({ where: { merchantId, checklistId: { in: ids }, equipmentId: { not: null } }, select: { checklistId: true, active: true } });
  return (id: number) => {
    const suyos = planes.filter((p) => p.checklistId === id);
    return { installations: suyos.length, paused: suyos.filter((p) => !p.active).length };
  };
}

// GET /admin/maintenance/listas — las de serie y las de la empresa
router.get('/listas', soloConMantenimientos, requireRole('admin'), async (req, res) => {
  try {
    const listas = await prisma.maintenanceChecklist.findMany({
      where: { merchantId: req.merchantId, archivedAt: null },
      orderBy: { id: 'asc' },
      select: COLUMNAS_DE_LISTA,
    });
    const uso = await usoDeListas(prisma, req.merchantId, listas.map((l) => l.id));
    return res.json({ deSerie, listas: listas.map((l) => ({ ...serializeLista(l), usedBy: uso(l.id) })) });
  } catch (err) {
    console.error('[GET /admin/maintenance/listas]', err);
    return res.status(500).json({ error: 'internal_error' });
  }
});

// POST /admin/maintenance/listas — la copia de la empresa de una lista de serie
router.post('/listas', soloConMantenimientos, requireRole('admin'), async (req, res) => {
  try {
    const parsed = copiaSchema.safeParse(req.body);
    if (!parsed.success) return res.status(400).json({ error: 'validation_error', details: parsed.error.flatten() });
    const plantilla = deSerie.find((p) => p.clave === parsed.data.clave);
    if (!plantilla) return res.status(404).json({ error: 'not_found' });
    const { clave: _clave, standardDate, ...columnas } = plantilla;
    const { fila, nueva } = await prisma.$transaction(async (tx) => {
      // Dos toques seguidos dan UNA copia. No hay índice único que lo diga, y mirar sin cerrojo no basta.
      await tx.$executeRaw`SELECT pg_advisory_xact_lock(${COPIA_DE_LISTA_LOCK_NS}::int, ${req.merchantId}::int)`;
      const ya = await tx.maintenanceChecklist.findFirst({
        where: { merchantId: req.merchantId, standardRef: plantilla.standardRef, archivedAt: null },
        select: COLUMNAS_DE_LISTA,
      });
      if (ya) return { fila: ya, nueva: false };
      const creada = await tx.maintenanceChecklist.create({
        data: { merchantId: req.merchantId, ...columnas, standardDate: new Date(standardDate) },
        select: COLUMNAS_DE_LISTA,
      });
      return { fila: creada, nueva: true };
    });
    return res.status(nueva ? 201 : 200).json(serializeLista(fila));
  } catch (err) {
    console.error('[POST /admin/maintenance/listas]', err);
    return res.status(500).json({ error: 'internal_error' });
  }
});

// SCRUM-2198at · Las que caben, contando también las copias de las de serie. Copiar una de serie no lo mira.
const LISTAS_MAX = 20;
const listaPropiaSchema = z.strictObject({
  name: z.string().trim().min(1).max(120), intervalMonths: meses, maxIntervalMonths: meses.nullable().default(null), items: z.unknown(),
});
/** Lo que dice una lista. La base no conserva el orden de las claves de cada punto: por eso no se comparan los objetos. */
const loQueDice = (l: { name: string; intervalMonths: number; maxIntervalMonths: number | null; items: unknown }) => JSON.stringify([
  l.name, l.intervalMonths, l.maxIntervalMonths, (l.items as PuntoDeLista[]).map((p) => [p.id, p.seccion, p.texto, p.ambito]),
]);

// POST /admin/maintenance/listas/propias — una lista desde cero. Nace sin norma: no es copia de ninguna de serie
router.post('/listas/propias', soloConMantenimientos, requireRole('admin'), async (req, res) => {
  try {
    const { items, ...datos } = leer(listaPropiaSchema, req.body);
    const puntos = validarItems(items);
    if (!puntos.ok) throw noVale(puntos.error, puntos.donde);
    exigirTope(datos.intervalMonths, datos.maxIntervalMonths);
    const merchantId = req.merchantId;
    const nueva = { ...datos, items: puntos.valor };
    const { fila, creada } = await prisma.$transaction(async (tx) => {
      // El mismo cerrojo que al copiar: contar y crear van seguidos, sin que otra petición entre en medio.
      await tx.$executeRaw`SELECT pg_advisory_xact_lock(${COPIA_DE_LISTA_LOCK_NS}::int, ${merchantId}::int)`;
      const suyas = await tx.maintenanceChecklist.findMany({ where: { merchantId, archivedAt: null }, orderBy: { id: 'asc' }, select: COLUMNAS_DE_LISTA });
      // La tabla no guarda la clave del envío: el reintento se reconoce porque dice exactamente lo mismo.
      const ya = suyas.find((l) => l.standardRef === null && loQueDice(l) === loQueDice(nueva));
      if (ya) return { fila: ya, creada: false };
      if (suyas.length >= LISTAS_MAX) throw new Rechazo(409, { error: 'demasiadas_listas', details: { max: LISTAS_MAX } });
      return { fila: await tx.maintenanceChecklist.create({ data: { merchantId, ...nueva }, select: COLUMNAS_DE_LISTA }), creada: true };
    });
    return res.status(creada ? 201 : 200).json(serializeLista(fila));
  } catch (err) { return contestarFallo(res, 'POST /admin/maintenance/listas/propias', err); }
});

// SCRUM-2198av · Pegada o en un archivo (base64), nunca las dos cosas.
const listaTraidaSchema = z.union([
  z.strictObject({ texto: z.string().min(1) }),
  z.strictObject({ fichero: z.string().min(1), hoja: z.number().int().positive().max(INT_COLUMNA_MAX).optional() }),
]);

// POST /admin/maintenance/listas/leer — lee la lista que trae la empresa y devuelve un borrador para repasar. No guarda nada
router.post('/listas/leer', soloConMantenimientos, requireRole('admin'), async (req, res) => {
  try {
    return res.json(await leerListaTraida(leer(listaTraidaSchema, req.body)));
  } catch (err) {
    if (err instanceof ListaIlegible) return res.status(err.esNuestro ? 503 : 400).json({ error: err.codigo, ...(err.max && { details: { max: err.max } }) });
    return contestarFallo(res, 'POST /admin/maintenance/listas/leer', err);
  }
});

// PUT /admin/maintenance/listas/:id — editar la copia: sube su versión
router.put('/listas/:id', soloConMantenimientos, requireRole('admin'), async (req, res) => {
  try {
    const id = Number(req.params.id);
    if (!cabeEnColumnaInt(id)) return res.status(400).json({ error: 'invalid_id' });
    const parsed = editarListaSchema.safeParse(req.body);
    if (!parsed.success) return res.status(400).json({ error: 'validation_error', details: parsed.error.flatten() });
    const { version, items, ...cambios } = parsed.data;
    const puntos = items === undefined ? null : validarItems(items);
    if (puntos && !puntos.ok) return res.status(400).json({ error: 'validation_error', details: { motivo: puntos.error, donde: puntos.donde } });

    const laSuya = { id, merchantId: req.merchantId, archivedAt: null };
    const actual = await prisma.maintenanceChecklist.findFirst({ where: laSuya, select: COLUMNAS_DE_LISTA });
    if (!actual) return res.status(404).json({ error: 'not_found' });
    const { intervalMonths, maxIntervalMonths } = { ...actual, ...cambios };
    if (maxIntervalMonths !== null && maxIntervalMonths < intervalMonths) {
      return res.status(400).json({ error: 'validation_error', details: { motivo: 'maximo_menor_que_intervalo', donde: 'maxIntervalMonths' } });
    }

    // La versión va en el `where`: quien llega segundo no escribe. Con ella casada, `actual` sigue siendo cierto.
    const { count } = await prisma.maintenanceChecklist.updateMany({
      where: { ...laSuya, version },
      data: { ...cambios, ...(puntos && { items: puntos.valor }), version: { increment: 1 } },
    });
    if (count === 0) return res.status(409).json({ error: 'version_conflict' });
    const guardada = await prisma.maintenanceChecklist.findFirst({ where: laSuya, select: COLUMNAS_DE_LISTA });
    if (!guardada) return res.status(404).json({ error: 'not_found' });
    return res.json(serializeLista(guardada));
  } catch (err) {
    console.error('[PUT /admin/maintenance/listas/:id]', err);
    return res.status(500).json({ error: 'internal_error' });
  }
});

// POST /admin/maintenance/listas/:id/archivar — SCRUM-2198au: deja de salir y de ocupar sitio. No se borra: lo ya hecho la nombra
router.post('/listas/:id/archivar', soloConMantenimientos, requireRole('admin'), async (req, res) => {
  try {
    const id = idDeLaRuta(req.params.id);
    const merchantId = req.merchantId;
    // Dentro del cerrojo de los planes (1759): ni un alta ni un Excel le cuelgan uno entre contarlos y archivarla. Y del de las listas.
    const archivada = await conCerrojo(merchantId, async (tx: Prisma.TransactionClient) => {
      await tx.$executeRaw`SELECT pg_advisory_xact_lock(${COPIA_DE_LISTA_LOCK_NS}::int, ${merchantId}::int)`;
      const suya = await tx.maintenanceChecklist.findFirst({ where: { id, merchantId }, select: { archivedAt: true } });
      if (!suya) throw noEncontrado();
      if (suya.archivedAt) return suya; // el segundo toque, o el reintento de uno que sí llegó
      const uso = (await usoDeListas(tx, merchantId, [id]))(id);
      if (uso.installations > 0) throw new Rechazo(409, { error: 'lista_en_uso', details: uso });
      const archivedAt = new Date();
      await tx.maintenanceChecklist.updateMany({ where: { id, merchantId, archivedAt: null }, data: { archivedAt } });
      return { archivedAt };
    });
    return res.json({ id, archivedAt: archivada.archivedAt });
  } catch (err) { return contestarFallo(res, 'POST /admin/maintenance/listas/:id/archivar', err); }
});

// ── SCRUM-2198f · INSTALACIONES, DETECTORES Y PLANES DE REVISIÓN ─────────────────────────────────────
//
// Una instalación es un `Equipment` sin padre; un detector, uno con `parentId`. UN SOLO NIVEL: el borrado baja por
// `parentId` hasta el fondo, y un ciclo lo dejaría dando vueltas.
// Los errores son códigos (`error` y `details.motivo`): la frase la pone la pantalla.

/** Lo que se le contesta a quien pide algo que no puede ser. Lanzado dentro de la transacción, la deshace. */
class Rechazo extends Error {
  constructor(readonly status: number, readonly cuerpo: { error: string; details?: unknown }) { super(cuerpo.error); }
}
const noEncontrado = (error = 'not_found') => new Rechazo(404, { error });
const noVale = (motivo: string, donde: string) => new Rechazo(400, { error: 'validation_error', details: { motivo, donde } });

function contestarFallo(res: Response, ruta: string, err: unknown) {
  if (err instanceof Rechazo) return res.status(err.status).json(err.cuerpo);
  console.error(`[${ruta}]`, err);
  // Se acabaron los 5 s de la transacción (o de esperar turno): la base lo ha deshecho todo y se puede volver a intentar.
  if (esCerrojoSaturado(err)) return res.status(ESTADO_CERROJO_SATURADO).json({ error: 'tiempo_agotado' });
  return res.status(500).json({ error: 'internal_error' });
}
function leer<T>(esquema: z.ZodType<T>, bruto: unknown): T {
  const parsed = esquema.safeParse(bruto);
  if (!parsed.success) throw new Rechazo(400, { error: 'validation_error', details: parsed.error.flatten() });
  return parsed.data;
}
function idDeLaRuta(bruto: unknown): number {
  const id = Number(bruto);
  if (!cabeEnColumnaInt(id)) throw new Rechazo(400, { error: 'invalid_id' });
  return id;
}

/** Cerrojo por empresa (1759): quién cuelga de quién y qué plan hay se mira y se escribe sin que otro cambie entre medias. */
const INSTALACIONES_LOCK_NS = 1759;
const conCerrojo = <T>(merchantId: number, hacer: (tx: Prisma.TransactionClient) => Promise<T>) => prisma.$transaction(async (tx) => {
  await tx.$executeRaw`SELECT pg_advisory_xact_lock(${INSTALACIONES_LOCK_NS}::int, ${merchantId}::int)`;
  return hacer(tx);
});

const idSchema = z.number().int().positive().max(INT_COLUMNA_MAX);
const textoOpcional = z.string().trim().max(200).nullable().optional().transform((v) => v || (v === undefined ? undefined : null));
const dia = z.string().refine((s) => /^20\d{2}-\d{2}-\d{2}$/.test(s) && diaExiste(s));
const paginaSchema = z.coerce.number().int().min(1).max(10_000).default(1);

// Los campos del aparato son los de la ficha del cliente (SCRUM-1833b), más los de la instalación.
const elementoSchema = equipoCreateSchema.extend({ location: textoOpcional });
const instalacionSchema = elementoSchema.extend({ customerId: idSchema, customerSiteId: idSchema.nullable().optional(), contractRef: textoOpcional });
const editarInstalacionSchema = instalacionSchema.omit({ customerId: true }).extend({ parentId: idSchema.nullable() }).partial()
  .refine((b) => Object.keys(b).length > 0, { message: 'nada_que_cambiar' });

// SCRUM-2198o · los filtros. Esquema cerrado: uno desconocido o mal escrito es un 400, nunca la lista entera en silencio.
// Los valores van separados por comas, cada uno codificado aparte. `poblaciones=` vacío no es «sin filtro»: es «los que no tienen población».
const numeros = (minimo: number) => z.string().regex(/^\d{1,10}(,\d{1,10})*$/).transform((s) => s.split(',').map(Number))
  .refine((ids) => ids.every((id) => id >= minimo && id <= INT_COLUMNA_MAX)).transform((ids) => ids.map(String)).optional();
const deEstos = (codigos: readonly string[]) => z.string().transform((s) => s.split(',')).refine((v) => v.every((c) => codigos.includes(c))).optional();
const textos = z.array(z.string().max(200));
const escrito = z.string().trim().max(200).transform(sinTildes).optional(); // vacío no filtra: es la caja recién borrada
const comunes = { clientes: numeros(1), clienteTexto: escrito, poblaciones: textos.optional(), poblacionTexto: escrito, q: escrito, pagina: paginaSchema };
const instalacionesSchema = z.strictObject({ ...comunes, customerId: z.coerce.number().int().positive().max(INT_COLUMNA_MAX).optional(), tipos: textos.refine((v) => v.every((t) => t.trim())).optional() });
const buscarSchema = z.strictObject({
  ...comunes, estado: deEstos(ESTADO), listas: numeros(1), listaTexto: escrito, tecnicos: numeros(0), tecnicoTexto: escrito, desde: dia.optional(), hasta: dia.optional(),
  visita: z.enum(VISITA).transform((v) => [v]).optional(), orden: z.enum(ORDEN).default('vence'),
}).refine((f) => !f.desde || !f.hasta || f.desde <= f.hasta, { path: ['desde'] });
/**
 * Los filtros tal como vienen. Los de texto se separan ANTES de descodificar: en `poblaciones=Palmas%2C%20Las,Getafe`
 * la primera coma es del nombre y la segunda separa, y en `req.query` ya no se distinguen. Repetido o ilegible no
 * es una lista, y el esquema lo rechaza.
 */
function filtrosDe(req: Request): Record<string, unknown> {
  const filtros: Record<string, unknown> = { ...req.query };
  const partes = (req.originalUrl.split('?')[1] ?? '').split('&');
  for (const clave of ['poblaciones', 'tipos']) {
    if (filtros[clave] === undefined) continue;
    const suyas = partes.filter((p) => p.startsWith(`${clave}=`));
    try {
      filtros[clave] = suyas.length === 1 && suyas[0].slice(clave.length + 1).split(',').map((v) => decodeURIComponent(v.replace(/\+/g, ' ')));
    } catch { filtros[clave] = null; } // «%E9» suelto
  }
  return filtros;
}

const fechaODejar = (v: string | null | undefined) => (v ? aFecha(v) : v);
const columnasDeEquipo = <T extends { installedOn?: string | null; warrantyUntil?: string | null }>(datos: T) =>
  ({ ...datos, installedOn: fechaODejar(datos.installedOn) as Date | null | undefined, warrantyUntil: fechaODejar(datos.warrantyUntil) as Date | null | undefined });

/** El sitio tiene que ser de ESE cliente de ESTA empresa: `customer_site_id` no tiene clave ajena que lo diga. */
async function exigirSitio(tx: Prisma.TransactionClient, merchantId: number, customerId: number, customerSiteId: number | null | undefined) {
  if (!customerSiteId) return;
  const sitio = await tx.customerSite.findFirst({ where: { id: customerSiteId, merchantId, customerId }, select: { id: true } });
  if (!sitio) throw noEncontrado('site_not_found');
}

/** La ficha entera: la instalación, sus detectores y sus planes. */
async function fichaDeInstalacion(merchantId: number, id: number, diceHistorial = false) {
  const [instalacion] = await instalacionesConNombres({ merchantId, id });
  if (!instalacion) throw noEncontrado();
  const [elements, planes, zona] = await Promise.all([
    instalacionesConNombres({ merchantId, parentId: id }),
    prisma.maintenancePlan.findMany({ where: { merchantId, ...SOLO_REVISIONES, equipmentId: id }, orderBy: { id: 'asc' }, select: COLUMNAS_DE_PLAN }),
    zonaDeLaEmpresa(merchantId),
  ]);
  const visitas = await visitasAbiertas(prisma, merchantId, planes.map((p) => p.id));
  const hecho = diceHistorial ? await conHistorial(prisma, merchantId, instalacion.customerId, planes.map((p) => p.id)) : null;
  return { ...instalacion, elements, plans: planes.map((p) => ({ ...planParaFuera(p, zona), openVisit: visitas.get(p.id) ?? null, ...(hecho && { hasHistory: hecho.has(p.id) }) })) };
}

// GET /admin/maintenance/instalaciones — las de la empresa, con sus filtros
router.get('/instalaciones', soloConMantenimientos, requireRole('admin'), async (req, res) => {
  try {
    return res.json(await listaDeInstalaciones(req.merchantId, leer(instalacionesSchema, filtrosDe(req))));
  } catch (err) { return contestarFallo(res, 'GET /admin/maintenance/instalaciones', err); }
});

// GET /admin/maintenance/instalaciones/:id — su ficha. Con `?historial=1`, qué revisiones se conservan si se borra (SCRUM-2198as)
router.get('/instalaciones/:id', soloConMantenimientos, requireRole('admin'), async (req, res) => {
  try {
    return res.json(await fichaDeInstalacion(req.merchantId, idDeLaRuta(req.params.id), req.query.historial === '1'));
  } catch (err) { return contestarFallo(res, 'GET /admin/maintenance/instalaciones/:id', err); }
});

// POST /admin/maintenance/instalaciones — alta
router.post('/instalaciones', soloConMantenimientos, requireRole('admin'), async (req, res) => {
  try {
    const datos = leer(instalacionSchema, req.body);
    // Con el cerrojo: «Deshacer» una importación no puede borrar su sitio entre mirarlo y crearla (SCRUM-2198u).
    const { id } = await conCerrojo(req.merchantId, async (tx: Prisma.TransactionClient) => {
      const cliente = await tx.customer.findFirst({ where: { id: datos.customerId, merchantId: req.merchantId }, select: { id: true } });
      if (!cliente) throw noEncontrado('customer_not_found');
      await exigirSitio(tx, req.merchantId, datos.customerId, datos.customerSiteId);
      return tx.equipment.create({ data: { ...columnasDeEquipo(datos), merchantId: req.merchantId }, select: { id: true } });
    });
    return res.status(201).json(await fichaDeInstalacion(req.merchantId, id));
  } catch (err) { return contestarFallo(res, 'POST /admin/maintenance/instalaciones', err); }
});

// POST /admin/maintenance/instalaciones/:id/elementos — un detector, sirena o teclado de esa instalación
router.post('/instalaciones/:id/elementos', soloConMantenimientos, requireRole('admin'), async (req, res) => {
  try {
    const parentId = idDeLaRuta(req.params.id);
    const datos = leer(elementoSchema, req.body);
    const { id } = await conCerrojo(req.merchantId, async (tx: Prisma.TransactionClient) => {
      const padre = await tx.equipment.findFirst({ where: { id: parentId, merchantId: req.merchantId }, select: { customerId: true, parentId: true } });
      if (!padre) throw noEncontrado();
      if (padre.parentId !== null) throw noVale('padre_es_un_elemento', 'parentId');
      // El cliente lo pone la instalación. El sitio no se repite: es el de ella, y si cambia no hay dos que divergan.
      return tx.equipment.create({ data: { ...columnasDeEquipo(datos), merchantId: req.merchantId, customerId: padre.customerId, parentId }, select: { id: true } });
    });
    const [elemento] = await instalacionesConNombres({ merchantId: req.merchantId, id });
    return res.status(201).json(elemento);
  } catch (err) { return contestarFallo(res, 'POST /admin/maintenance/instalaciones/:id/elementos', err); }
});

// PUT /admin/maintenance/instalaciones/:id — editar una instalación o un detector, y moverlo con `parentId`
router.put('/instalaciones/:id', soloConMantenimientos, requireRole('admin'), async (req, res) => {
  try {
    const id = idDeLaRuta(req.params.id);
    const datos = leer(editarInstalacionSchema, req.body);
    await conCerrojo(req.merchantId, async (tx: Prisma.TransactionClient) => {
      const laSuya = { id, merchantId: req.merchantId };
      const actual = await tx.equipment.findFirst({ where: laSuya, select: { customerId: true, parentId: true } });
      if (!actual) throw noEncontrado();
      const padreId = datos.parentId === undefined ? actual.parentId : datos.parentId;
      if (datos.parentId) await exigirPadre(tx, req.merchantId, id, actual.customerId, datos.parentId);
      if (padreId !== null && datos.customerSiteId) throw noVale('sitio_es_de_la_instalacion', 'customerSiteId');
      await exigirSitio(tx, req.merchantId, actual.customerId, datos.customerSiteId);
      await tx.equipment.updateMany({ where: laSuya, data: { ...columnasDeEquipo(datos), ...(padreId !== null && { customerSiteId: null }) } });
    });
    return res.json(await fichaDeInstalacion(req.merchantId, id));
  } catch (err) { return contestarFallo(res, 'PUT /admin/maintenance/instalaciones/:id', err); }
});

/** Quién puede ser padre: una instalación del mismo cliente. Y quién puede colgar: lo que no tiene ni detectores ni plan. */
async function exigirPadre(tx: Prisma.TransactionClient, merchantId: number, id: number, customerId: number, parentId: number) {
  if (parentId === id) throw noVale('padre_de_si_mismo', 'parentId');
  const padre = await tx.equipment.findFirst({ where: { id: parentId, merchantId, customerId }, select: { parentId: true } });
  if (!padre) throw noEncontrado('parent_not_found');
  if (padre.parentId !== null) throw noVale('padre_es_un_elemento', 'parentId');
  if (await tx.equipment.count({ where: { merchantId, parentId: id } })) throw noVale('tiene_elementos', 'parentId');
  if (await tx.maintenancePlan.count({ where: { merchantId, equipmentId: id } })) throw noVale('tiene_planes', 'parentId');
  if (await tx.maintenanceFee.count({ where: { merchantId, equipmentId: id } })) throw noVale('tiene_cuota', 'parentId');
}

// ── SCRUM-2198ak · LA CUOTA DE UNA INSTALACIÓN ───────────────────────────────────────────────────────
//
// Va en su propia ruta y no dentro de la ficha: lleva precios, y así no se cuela en ninguna otra respuesta. Aquí no se
// emite nada.

type LectorDeInstalacion = Pick<Prisma.TransactionClient, 'equipment'>; // solo lee: no pide una transacción
/** Una instalación de esta empresa. Un detector no tiene cuota: se cobra la alarma entera. */
async function exigirInstalacion(db: LectorDeInstalacion, merchantId: number, id: number) {
  const instalacion = await db.equipment.findFirst({ where: { id, merchantId }, select: { parentId: true } });
  if (!instalacion) throw noEncontrado();
  if (instalacion.parentId !== null) throw noVale('no_es_instalacion', 'id');
}
/** Lee el cuerpo y contesta el primer fallo con su código y su sitio: `lines.2.price`. */
function leerConMotivo<T>(esquema: z.ZodType<T>, bruto: unknown): T {
  const parsed = esquema.safeParse(bruto);
  if (!parsed.success) throw noVale(parsed.error.issues[0].message, parsed.error.issues[0].path.join('.'));
  return parsed.data;
}
/** Con el cerrojo de la empresa y la instalación sujeta: borrarla desde la ficha del cliente no coge ese cerrojo. */
const conLaInstalacion = (merchantId: number, id: number, hacer: (tx: Prisma.TransactionClient) => ReturnType<typeof guardarCuota>) =>
  conCerrojo(merchantId, async (tx: Prisma.TransactionClient) => {
    await tx.$executeRaw`SELECT id FROM equipments WHERE id = ${id}::int AND merchant_id = ${merchantId}::int FOR KEY SHARE`;
    await exigirInstalacion(tx, merchantId, id);
    const hecho = await hacer(tx);
    if ('conflicto' in hecho) throw new Rechazo(409, { error: 'version_conflict', details: { fee: hecho.conflicto } });
    if ('conPeriodos' in hecho) throw new Rechazo(409, { error: 'fee_has_periods' });
    if ('hastaAntes' in hecho) throw noVale('hasta_antes', 'endsOn');
    if ('noAntesDe' in hecho) throw new Rechazo(409, { error: 'fee_start_before_billed', details: { from: hecho.noAntesDe } }); // SCRUM-2198an
    return hecho;
  });

// GET /admin/maintenance/instalaciones/:id/cuota — `fee: null` si no tiene
router.get('/instalaciones/:id/cuota', soloConMantenimientos, requireRole('admin'), async (req, res) => {
  try {
    const id = idDeLaRuta(req.params.id);
    await exigirInstalacion(prisma, req.merchantId, id);
    return res.json({ fee: await leerCuota(prisma, req.merchantId, id) });
  } catch (err) { return contestarFallo(res, 'GET /admin/maintenance/instalaciones/:id/cuota', err); }
});

// PUT /admin/maintenance/instalaciones/:id/cuota — ponerla o cambiarla, entera
router.put('/instalaciones/:id/cuota', soloConMantenimientos, requireRole('admin'), async (req, res) => {
  try {
    const id = idDeLaRuta(req.params.id);
    const datos = leerConMotivo(cuotaSchema, {
      lines: req.body?.lines, intervalMonths: req.body?.intervalMonths, firstPeriodStart: req.body?.firstPeriodStart, billWhen: req.body?.billWhen,
      batteryIncluded: req.body?.batteryIncluded, endsOn: req.body?.endsOn, updatedAt: req.body?.updatedAt,
    });
    const hoy = diaNaturalEn(new Date(), await zonaDeLaEmpresa(req.merchantId));
    return res.json(await conLaInstalacion(req.merchantId, id, (tx: Prisma.TransactionClient) => guardarCuota(tx, req.merchantId, id, datos, hoy)));
  } catch (err) { return contestarFallo(res, 'PUT /admin/maintenance/instalaciones/:id/cuota', err); }
});

// DELETE /admin/maintenance/instalaciones/:id/cuota — quitarla (`?updatedAt=`, la que se tenía delante). Repetirlo no falla
router.delete('/instalaciones/:id/cuota', soloConMantenimientos, requireRole('admin'), async (req, res) => {
  try {
    const id = idDeLaRuta(req.params.id);
    const updatedAt = leerConMotivo(z.iso.datetime({ error: 'version' }), req.query.updatedAt);
    return res.json(await conLaInstalacion(req.merchantId, id, (tx: Prisma.TransactionClient) => quitarCuota(tx, req.merchantId, id, updatedAt)));
  } catch (err) { return contestarFallo(res, 'DELETE /admin/maintenance/instalaciones/:id/cuota', err); }
});

// ── SCRUM-2198an · LOS PERIODOS DE LA CUOTA Y SU FACTURA ─────────────────────────────────────────────
//
// 🔴 Facturar contesta 409 aunque `MAINTENANCE_ENABLED` esté puesto, mientras los recordatorios automáticos no excluyan estas facturas:
// `LOS_RECORDATORIOS_LAS_EXCLUYEN`, en `facturaDeLaCuota.ts`.

// GET /admin/maintenance/instalaciones/:id/cuota/periodos — qué toca facturar, con su importe, y si no se puede, por qué
router.get('/instalaciones/:id/cuota/periodos', soloConMantenimientos, requireRole('admin'), verPeriodos);

// POST /admin/maintenance/instalaciones/:id/cuota/facturar — emite UNA factura, la del periodo que se está viendo
router.post('/instalaciones/:id/cuota/facturar', soloConMantenimientos, requireRole('admin'), emitirPeriodo);

const cierreSchema = z.strictObject({ periodStart: dia, periodEnd: dia, closedAs: z.enum(CIERRES).nullable() });

// PUT /admin/maintenance/instalaciones/:id/cuota/periodos — «facturado fuera de YaQu», «no se cobra», o volver a abrirlo (`closedAs: null`)
router.put('/instalaciones/:id/cuota/periodos', soloConMantenimientos, requireRole('admin'), async (req, res) => {
  try {
    const id = idDeLaRuta(req.params.id);
    const { closedAs, ...dias } = leer(cierreSchema, { periodStart: req.body?.periodStart, periodEnd: req.body?.periodEnd, closedAs: req.body?.closedAs });
    const merchantId = req.merchantId;
    const zona = await zonaDeLaEmpresa(merchantId);
    await prisma.$transaction(async (tx: Prisma.TransactionClient) => {
      await exigirInstalacion(tx, merchantId, id);
      const cuota = await tx.maintenanceFee.findFirst({ where: { merchantId, equipmentId: id }, select: { id: true } });
      if (!cuota) throw new Rechazo(409, { error: 'sin_cuota' });
      await conLaCuotaSujeta(tx, merchantId, [cuota.id], async (tx: Prisma.TransactionClient) => {
        const ahora = await leerPeriodos(tx, merchantId, id, zona);
        const periodo = ahora?.periodos.find((p) => p.periodStart === dias.periodStart && p.periodEnd === dias.periodEnd);
        if (!periodo || ahora?.feeId !== cuota.id) throw new Rechazo(409, { error: 'cuota_cambiada' });
        if (periodo.state === 'baja') throw new Rechazo(409, { error: 'periodo_no_facturable', details: { state: periodo.state, dueOn: null } });
        if (!(await cerrarPeriodo(tx, merchantId, cuota.id, dias, closedAs))) throw new Rechazo(409, { error: 'periodo_ya_facturado' });
      });
    });
    return res.json(await loQueTocaFacturar(merchantId, id));
  } catch (err) { return contestarFallo(res, 'PUT /admin/maintenance/instalaciones/:id/cuota/periodos', err); }
});

// ── SCRUM-2198ar · LAS CUOTAS QUE TOCA FACTURAR, DE TODA LA EMPRESA. Solo lee: cada factura se pide aparte, con la ruta de arriba. ──
const cuotasSchema = z.strictObject({ ...comunes, estado: deEstos(ESTADO_DE_CUOTA), desde: dia.optional(), hasta: dia.optional(), orden: z.enum(ORDEN).default('vence') })
  .refine(({ desde, hasta }) => !desde || !hasta || desde <= hasta, { path: ['desde'] });

// GET /admin/maintenance/cuotas — cada instalación con su periodo pendiente, y con los filtros de las otras listas
router.get('/cuotas', soloConMantenimientos, requireRole('admin'), async (req, res) => {
  try {
    return res.json(await buscarCuotas(req.merchantId, leer(cuotasSchema, filtrosDe(req))));
  } catch (err) { return contestarFallo(res, 'GET /admin/maintenance/cuotas', err); }
});

const planSchema = z.strictObject({
  equipmentId: idSchema,
  checklistId: idSchema,
  title: z.string().trim().min(1).max(120).optional(),
  intervalMonths: meses.optional(),
  maxIntervalMonths: meses.nullable().optional(),
  lastDoneOn: dia.nullable().optional(),
  nextDueOn: dia.optional(),
});
const editarPlanSchema = z.strictObject({
  title: z.string().trim().min(1).max(120), intervalMonths: meses, maxIntervalMonths: meses.nullable(), nextDueOn: dia, active: z.boolean(),
}).partial().refine((b) => Object.keys(b).length > 0, { message: 'nada_que_cambiar' });

const exigirTope = (intervalMonths: number, maxIntervalMonths: number | null) => {
  if (maxIntervalMonths !== null && maxIntervalMonths < intervalMonths) throw noVale('maximo_menor_que_intervalo', 'maxIntervalMonths');
};

// POST /admin/maintenance/planes — el plan de revisión de una instalación, con los plazos de su lista si no se dicen otros
router.post('/planes', soloConMantenimientos, requireRole('admin'), async (req, res) => {
  try {
    const { equipmentId, checklistId, nextDueOn, lastDoneOn, ...dicho } = leer(planSchema, req.body);
    const merchantId = req.merchantId;
    const zona = await zonaDeLaEmpresa(merchantId);
    if (lastDoneOn && lastDoneOn > diaNaturalEn(new Date(), zona)) throw noVale('ultima_en_el_futuro', 'lastDoneOn');
    const { plan, nuevo } = await conCerrojo(merchantId, async (tx: Prisma.TransactionClient) => {
      const instalacion = await tx.equipment.findFirst({ where: { id: equipmentId, merchantId }, select: { customerId: true, parentId: true } });
      if (!instalacion) throw noEncontrado('installation_not_found');
      if (instalacion.parentId !== null) throw noVale('no_es_instalacion', 'equipmentId'); // la revisión es de la instalación entera
      const lista = await tx.maintenanceChecklist.findFirst({
        where: { id: checklistId, merchantId, archivedAt: null }, select: { name: true, intervalMonths: true, maxIntervalMonths: true },
      });
      if (!lista) throw noEncontrado('checklist_not_found');
      // Un plan por instalación y lista, aunque esté pausado: dos toques no dan dos, y el pausado se reanuda.
      const ya = await tx.maintenancePlan.findFirst({ where: { merchantId, ...SOLO_REVISIONES, equipmentId, checklistId }, select: COLUMNAS_DE_PLAN });
      if (ya) return { plan: ya, nuevo: false };
      const intervalMonths = dicho.intervalMonths ?? lista.intervalMonths;
      const maxIntervalMonths = dicho.maxIntervalMonths === undefined ? lista.maxIntervalMonths : dicho.maxIntervalMonths;
      exigirTope(intervalMonths, maxIntervalMonths);
      const vence = nextDueOn ?? (lastDoneOn && sumarMeses(lastDoneOn, intervalMonths));
      if (!vence) throw noVale('falta_fecha', 'nextDueOn');
      const creado = await tx.maintenancePlan.create({
        data: {
          merchantId, customerId: instalacion.customerId, equipmentId, checklistId, title: dicho.title ?? lista.name,
          intervalMonths, maxIntervalMonths, lastDoneOn: lastDoneOn ? aFecha(lastDoneOn) : null,
          nextDueAt: venceElDia(vence, zona),
          proposeQuote: false, // SIEMPRE: por defecto la columna es `true`, y el aviso diario le haría un presupuesto
        },
        select: COLUMNAS_DE_PLAN,
      });
      return { plan: creado, nuevo: true };
    });
    return res.status(nuevo ? 201 : 200).json(planParaFuera(plan, zona));
  } catch (err) { return contestarFallo(res, 'POST /admin/maintenance/planes', err); }
});

// PUT /admin/maintenance/planes/:id — cambiar la fecha o los plazos, pausar (`active: false`) y reanudar
router.put('/planes/:id', soloConMantenimientos, requireRole('admin'), async (req, res) => {
  try {
    const id = idDeLaRuta(req.params.id);
    const { nextDueOn, ...cambios } = leer(editarPlanSchema, req.body);
    const zona = await zonaDeLaEmpresa(req.merchantId);
    const plan = await conCerrojo(req.merchantId, async (tx: Prisma.TransactionClient) => {
      // Solo planes de revisión: mover la fecha de uno de los de antes haría saltar su propuesta de presupuesto.
      const elSuyo = { id, merchantId: req.merchantId, ...SOLO_REVISIONES };
      const actual = await tx.maintenancePlan.findFirst({ where: elSuyo, select: COLUMNAS_DE_PLAN });
      if (!actual) throw noEncontrado();
      const { intervalMonths, maxIntervalMonths } = { ...actual, ...cambios };
      exigirTope(intervalMonths, maxIntervalMonths);
      await tx.maintenancePlan.updateMany({ where: elSuyo, data: { ...cambios, ...(nextDueOn && { nextDueAt: venceElDia(nextDueOn, zona) }) } });
      return tx.maintenancePlan.findFirst({ where: elSuyo, select: COLUMNAS_DE_PLAN });
    });
    if (!plan) throw noEncontrado();
    return res.json(planParaFuera(plan, zona));
  } catch (err) { return contestarFallo(res, 'PUT /admin/maintenance/planes/:id', err); }
});

const visitaSchema = z.strictObject({
  // Con su zona («Z» o «+01:00»): sin ella, las 9:00 las contaría el reloj del servidor.
  scheduledAt: z.iso.datetime({ offset: true }).refine((s) => /^20\d{2}-/.test(s)),
  // Obligatoria aunque vaya vacía: vacía es «voy yo», el propietario, que no tiene ficha de técnico.
  assignedUserIds: z.array(idSchema).max(50),
});

// POST /admin/maintenance/planes/:id/visitas — SCRUM-2198h: «Crear visita». La revisión pasa a ser un trabajo.
// No avisa a nadie: ni al cliente ni al técnico. Y no lleva presupuesto: es un trabajo directo, con su fecha y su gente.
router.post('/planes/:id/visitas', soloConMantenimientos, requireRole('admin'), async (req, res) => {
  try {
    const id = idDeLaRuta(req.params.id);
    const datos = leer(visitaSchema, req.body);
    const merchantId = req.merchantId;
    const asignados = normalizarAsignados(datos.assignedUserIds);
    const zona = await zonaDeLaEmpresa(merchantId);
    const visita = await conCerrojo(merchantId, async (tx: Prisma.TransactionClient) => {
      const plan = await tx.maintenancePlan.findFirst({ where: { id, merchantId, ...SOLO_REVISIONES }, select: COLUMNAS_DE_PLAN });
      if (!plan) throw noEncontrado();
      if (!plan.active) throw new Rechazo(409, { error: 'plan_paused' });
      const abierta = (await visitasAbiertas(tx, merchantId, [id])).get(id);
      if (abierta) throw new Rechazo(409, { error: 'visit_already_open', details: abierta });
      const instalacion = await tx.equipment.findFirst({
        where: { id: plan.equipmentId as number, merchantId }, select: { id: true, customerId: true, customerSiteId: true },
      });
      if (!instalacion) throw noEncontrado('installation_not_found');
      const suyos = await tx.teamMember.count({ where: { id: { in: asignados }, merchantId, status: { not: 'suspended' } } });
      if (suyos !== asignados.length) throw new Rechazo(400, { error: 'invalid_assignee' });
      const sitio = instalacion.customerSiteId === null ? null : await tx.customerSite.findFirst({
        where: { id: instalacion.customerSiteId, merchantId }, select: { address: true, postalCode: true, city: true },
      });
      const { nextDueOn } = planParaFuera(plan, zona);
      const trabajo = await tx.job.create({
        data: {
          merchantId, customerId: instalacion.customerId, equipmentId: instalacion.id,
          maintenancePlanId: id, maintenanceDueOn: aFecha(nextDueOn), // el día que tocaba: el plan avanza y esto no
          status: 'agendado', scheduledAt: new Date(datos.scheduledAt),
          titulo: plan.title, tipoIntervencion: 'MANTENIMIENTO',
          direccion: normalizarJobDireccion([sitio?.address, sitio?.postalCode, sitio?.city].filter(Boolean).join(', ')),
          operarioId: req.teamMemberId ?? null, assignedUserId: principalDe(asignados),
        },
        select: { id: true, scheduledAt: true },
      });
      await escribirAsignados(tx as unknown as ClienteDeAsignacion, trabajo.id, asignados);
      return { jobId: trabajo.id, scheduledAt: trabajo.scheduledAt, dueOn: nextDueOn };
    });
    recordAudit({ merchantId, teamMemberId: req.teamMemberId ?? null, action: 'trabajo_creado', entityType: 'job', entityId: visita.jobId });
    return res.status(201).json(visita);
  } catch (err) { return contestarFallo(res, 'POST /admin/maintenance/planes/:id/visitas', err); }
});

// ── SCRUM-2198am · UNA REVISIÓN HECHA A DISTANCIA O EN PAPEL ─────────────────────────────────────────
//
// La que no pasó por un parte de YaQu. No crea trabajo, ni parte, ni aviso: mueve la fecha del plan y queda en su historial,
// donde siempre dice que no está firmada aquí.

const deFueraSchema = z.object({
  doneOn: dia,
  how: z.enum(COMO),
  // Uno de los dos. `doneById: null` es el propietario, como en la visita; el nombre es para quien no está en el equipo.
  doneById: idSchema.nullable().optional(),
  doneByName: z.string().trim().min(1).max(120).optional(),
  note: z.string().trim().max(500).nullable().optional().transform((v) => v || null),
  claveEnvio: z.string().refine(claveDeEnvioValida),
}).refine((b) => (b.doneById === undefined) !== (b.doneByName === undefined), { path: ['doneById'] });

async function quienLaHizo(tx: Prisma.TransactionClient, merchantId: number, id: number | null | undefined, nombre: string | undefined): Promise<QuienLaHizo> {
  if (nombre !== undefined) return { kind: 'other', id: null, name: nombre };
  if (id == null) return { kind: 'owner', id: null, name: null };
  // También quien ya no está activo: la pudo hacer cuando lo estaba.
  const suyo = await tx.teamMember.findFirst({ where: { id, merchantId }, select: { name: true } });
  if (!suyo) throw new Rechazo(400, { error: 'invalid_assignee' });
  return { kind: 'member', id, name: suyo.name };
}

// POST /admin/maintenance/planes/:id/revisiones-de-fuera — apuntarla. Repetir el envío con su clave no la apunta dos veces
router.post('/planes/:id/revisiones-de-fuera', soloConMantenimientos, requireRole('admin'), async (req, res) => {
  try {
    const id = idDeLaRuta(req.params.id);
    const { doneById, doneByName, ...datos } = leer(deFueraSchema, {
      doneOn: req.body?.doneOn, how: req.body?.how, doneById: req.body?.doneById, doneByName: req.body?.doneByName,
      note: req.body?.note, claveEnvio: req.body?.claveEnvio,
    });
    const merchantId = req.merchantId;
    const zona = await zonaDeLaEmpresa(merchantId);
    if (datos.doneOn > diaNaturalEn(new Date(), zona)) throw noVale('fecha_en_el_futuro', 'doneOn');
    const r = await conCerrojo(merchantId, async (tx: Prisma.TransactionClient) => apuntarDeFuera(
      tx, merchantId, id, { ...datos, doneBy: await quienLaHizo(tx, merchantId, doneById, doneByName) }, { teamMemberId: req.teamMemberId ?? null, zona },
    ));
    if (!r) throw noEncontrado();
    if (r.no) throw new Rechazo(409, r.no);
    return res.status(r.nueva ? 201 : 200).json({ revision: r.revision, plan: r.plan });
  } catch (err) { return contestarFallo(res, 'POST /admin/maintenance/planes/:id/revisiones-de-fuera', err); }
});

// DELETE /admin/maintenance/planes/:id/revisiones-de-fuera/:revisionId — deshacerla: el plan vuelve a como estaba, si nada viene detrás
router.delete('/planes/:id/revisiones-de-fuera/:revisionId', soloConMantenimientos, requireRole('admin'), async (req, res) => {
  try {
    const [id, revisionId] = [idDeLaRuta(req.params.id), idDeLaRuta(req.params.revisionId)];
    const merchantId = req.merchantId;
    const zona = await zonaDeLaEmpresa(merchantId);
    const r = await conCerrojo(merchantId, (tx: Prisma.TransactionClient) => deshacerDeFuera(tx, merchantId, id, revisionId, { teamMemberId: req.teamMemberId ?? null, zona }));
    if (!r) throw noEncontrado();
    if (r.no) throw new Rechazo(409, r.no);
    return res.json({ plan: r.plan });
  } catch (err) { return contestarFallo(res, 'DELETE /admin/maintenance/planes/:id/revisiones-de-fuera/:revisionId', err); }
});

// GET /admin/maintenance/planes/:id/historial — las hechas: firmadas en YaQu y de fuera, cada una con su origen
router.get('/planes/:id/historial', soloConMantenimientos, requireRole('admin'), async (req, res) => {
  try {
    const historial = await historialDelPlan(prisma, req.merchantId, idDeLaRuta(req.params.id), await zonaDeLaEmpresa(req.merchantId));
    if (!historial) throw noEncontrado();
    return res.json(historial);
  } catch (err) { return contestarFallo(res, 'GET /admin/maintenance/planes/:id/historial', err); }
});

// GET /admin/maintenance/revisiones — vencidas, este mes y próximas
router.get('/revisiones', soloConMantenimientos, requireRole('admin'), async (req, res) => {
  try {
    const { pagina } = leer(z.strictObject({ pagina: paginaSchema }), req.query);
    return res.json(await agendaDeRevisiones(req.merchantId, new Date(), pagina));
  } catch (err) { return contestarFallo(res, 'GET /admin/maintenance/revisiones', err); }
});

// ── SCRUM-2198m · TRAER INSTALACIONES DE UN EXCEL ────────────────────────────────────────────────────
//
// El contrato de los otros importadores: el fichero va en base64, «analizar» no escribe y «ejecutar» exige la huella del
// fichero que se vio. No avisa a nadie.

/**
 * Lo que cabe con margen en los 5 s de la transacción, medido: la mitad de filas que los otros importadores, porque cada una
 * escribe su instalación, su revisión y sus detectores. Y una celda puede traer cien («100 PIR»), así que también se cuentan.
 */
const FILAS_MAX = 2500, DETECTORES_MAX = 15_000;
const demasiadas = (error: 'demasiadas_filas' | 'demasiados_detectores', max: number) => new Rechazo(400, { error, details: { max } });
/** SCRUM-2198ap · Lo que se contesta de las cuotas para todo el Excel. Ninguna tiene respuesta por defecto. */
const deLasCuotas = z.strictObject({
  conIva: z.boolean().nullable().default(null), iva: z.number().refine((v) => invalidTipoIva(v) === null).nullable().default(null), meses: meses.nullable().default(null),
  cuando: cuotaSchema.shape.billWhen.nullable().default(null), hasta: z.enum(['cubierto', 'empieza']).nullable().default(null),
});
const loQueContesta = z.object({
  mesesSiNoDice: meses.nullable().default(null), crearSitios: z.boolean().default(false), cuota: deLasCuotas.prefault({}), // SCRUM-2198u: los sitios
  // SCRUM-2198at · con qué lista se revisa lo de cada plazo, cuando la empresa tiene varias.
  listas: z.array(z.strictObject({ meses, checklistId: idSchema })).max(60).refine((v) => new Set(v.map((r) => r.meses)).size === v.length).default([]),
});

async function prepararInstalaciones(req: Request, para: 'analizar' | 'ejecutar') {
  const { mesesSiNoDice, crearSitios, cuota, listas } = leer(loQueContesta, req.body ?? {});
  const p = await prepararImportacion(req.body, fichaDeInstalaciones, para);
  if (p.ok ? p.tabla.filas.length > FILAS_MAX : p.error === 'demasiadas_filas') throw demasiadas('demasiadas_filas', FILAS_MAX);
  if (!p.ok) throw new Rechazo(p.status, { error: p.error });
  const detectores = p.plan.filas.reduce((n, f) => n + (f.datos?.detectores.length ?? 0), 0);
  if (detectores > DETECTORES_MAX) throw demasiadas('demasiados_detectores', DETECTORES_MAX);
  const zona = await zonaDeLaEmpresa(req.merchantId);
  return { ...p, ctx: { zona, hoy: diaNaturalEn(new Date(), zona), mesesSiNoDice, crearSitios, listas, leida: quienEsCadaFila(p.tabla.filas, p.plan.mapeo.columnas), cuota: { ...cuota, decimal: ((req.body as { decimal?: ',' | '.' | null }).decimal) ?? null } } }; // `decimal` ya lo ha mirado `prepararImportacion`
}
function loteDeLaRuta(bruto: unknown): string {
  if (!loteValido(bruto)) throw new Rechazo(400, { error: 'invalid_lote' });
  return bruto;
}

// POST /admin/maintenance/import/analizar — la vista previa. No escribe nada
router.post('/import/analizar', soloConMantenimientos, requireRole('admin'), async (req, res) => {
  try {
    const { huella, tabla, plan, ctx } = await prepararInstalaciones(req, 'analizar');
    const { instalaciones: _dentro, completan: _tambien, ...cotejado } = await cotejar(prisma, req.merchantId, plan, ctx);
    return res.json({ huella, codificacion: tabla.codificacion, origen: plan.origen, hoja: plan.hoja, mapeo: plan.mapeo, columnas: plan.columnas, ...cotejado });
  } catch (err) { return contestarFallo(res, 'POST /admin/maintenance/import/analizar', err); }
});

// POST /admin/maintenance/import/ejecutar — las crea, todas o ninguna
router.post('/import/ejecutar', soloConMantenimientos, requireRole('admin'), async (req, res) => {
  try {
    const { huella, plan, ctx } = await prepararInstalaciones(req, 'ejecutar');
    const merchantId = req.merchantId;
    const r = await conCerrojo(merchantId, (tx: Prisma.TransactionClient) => importar(tx, merchantId, plan, ctx));
    if ('faltaContestar' in r) throw new Rechazo(409, { error: 'falta_contestar', details: { cuales: r.faltaContestar } }); // SCRUM-2198ap
    if ('faltanListas' in r) throw new Rechazo(409, { error: 'faltan_listas', details: { claves: r.faltanListas } });
    recordAudit({
      merchantId, teamMemberId: req.teamMemberId ?? null, action: 'importacion_ejecutada', entityType: 'equipment',
      meta: { huella, ...r.recuento, lote: r.lote }, // cifras, nunca filas: ahí hay datos de clientes
    });
    return res.json(r);
  } catch (err) { return contestarFallo(res, 'POST /admin/maintenance/import/ejecutar', err); }
});

// GET /admin/maintenance/import/lotes — los que quedan (50 como mucho), del más nuevo al más viejo: para deshacer otro día
router.get('/import/lotes', soloConMantenimientos, requireRole('admin'), async (req, res) => {
  try {
    return res.json({ lotes: await lotesDeImportacion(prisma, req.merchantId) });
  } catch (err) { return contestarFallo(res, 'GET /admin/maintenance/import/lotes', err); }
});

// GET /admin/maintenance/import/lote/:lote/previa — qué se quitaría y qué no
router.get('/import/lote/:lote/previa', soloConMantenimientos, requireRole('admin'), async (req, res) => {
  try {
    const previa = await previaDeDeshacer(prisma, req.merchantId, loteDeLaRuta(req.params.lote));
    if (!previa) throw noEncontrado();
    return res.json(paraDeshacer(previa));
  } catch (err) { return contestarFallo(res, 'GET /admin/maintenance/import/lote/:lote/previa', err); }
});

// POST /admin/maintenance/import/lote/:lote/deshacer — quita lo del lote que nadie ha usado
router.post('/import/lote/:lote/deshacer', soloConMantenimientos, requireRole('admin'), async (req, res) => {
  try {
    const lote = loteDeLaRuta(req.params.lote);
    const hecho = await conCerrojo(req.merchantId, (tx: Prisma.TransactionClient) => deshacer(tx, req.merchantId, lote));
    if (!hecho) throw noEncontrado();
    return res.json(paraDeshacer(hecho));
  } catch (err) { return contestarFallo(res, 'POST /admin/maintenance/import/lote/:lote/deshacer', err); }
});

const paraDeshacer = ({ seQuitan, seQuedan, sitios, cuotas }: NonNullable<Awaited<ReturnType<typeof previaDeDeshacer>>>) => ({
  seQuitan: seQuitan.map(({ id, name, elementos, planes }) => ({ id, name, detectores: elementos.length, planes: planes.length })), seQuedan, sitios,
  ...(cuotas && { cuotas: { seQuitan: cuotas.seQuitan.map(({ equipmentId, name }) => ({ id: equipmentId, name })), seQuedan: cuotas.seQuedan.map(({ equipmentId, name, motivo }) => ({ id: equipmentId, name, motivos: [motivo] })) } }),
});

// GET /admin/maintenance/revisiones/buscar — SCRUM-2198o: lo que vence y lo pausado en una lista, con sus filtros
router.get('/revisiones/buscar', soloConMantenimientos, requireRole('admin'), async (req, res) => {
  try {
    return res.json(await buscarRevisiones(req.merchantId, new Date(), leer(buscarSchema, filtrosDe(req))));
  } catch (err) { return contestarFallo(res, 'GET /admin/maintenance/revisiones/buscar', err); }
});

function serialize(p: {
  id: number; customerId: number; quoteId: number | null; title: string;
  intervalMonths: number; nextDueAt: Date; active: boolean; rejectedStreak: number;
}) {
  return {
    id: p.id,
    customerId: p.customerId,
    quoteId: p.quoteId,
    title: p.title,
    intervalMonths: p.intervalMonths,
    nextDueAt: p.nextDueAt,
    active: p.active,
    rejectedStreak: p.rejectedStreak,
  };
}

export default router;
