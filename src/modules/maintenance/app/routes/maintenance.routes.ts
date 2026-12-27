// src/modules/maintenance/app/routes/maintenance.routes.ts — MANT-1 (A15.1)
// Alta del plan desde el toggle del presupuesto aceptado + cancelación.
// SCRUM-2198e: las listas de comprobación de las revisiones, bajo `/listas` (de serie, copia de la empresa y edición).
// Todo tras flag MAINTENANCE_ENABLED (merchant opt-in, OFF): sin flag → 404.
import { cabeEnColumnaInt, INT_COLUMNA_MAX } from '../../../../core/validation/enteroDeColumna'; // SCRUM-1379
import { Router, type RequestHandler } from 'express';
import { Prisma } from '@prisma/client';
import { z } from 'zod';
import { prisma } from '../../../../core/db/prisma';
import { isFlagEnabled } from '../../../../core/flags';
import { addMonths } from '../../domain/maintenance.service';
import { itemsDeFabrica, PLANTILLAS_DE_ALARMA, validarItems } from '../../../jobs/domain/listasDeAlarmas'; // SCRUM-2198e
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
    console.error('[/admin/maintenance/listas]', err);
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

// GET /admin/maintenance/listas — las de serie y las de la empresa
router.get('/listas', soloConMantenimientos, requireRole('admin'), async (req, res) => {
  try {
    const listas = await prisma.maintenanceChecklist.findMany({
      where: { merchantId: req.merchantId, archivedAt: null },
      orderBy: { id: 'asc' },
      select: COLUMNAS_DE_LISTA,
    });
    return res.json({ deSerie, listas: listas.map(serializeLista) });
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
