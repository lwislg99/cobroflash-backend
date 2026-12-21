// src/modules/quoteRequests/app/routes/quoteRequests.routes.ts
import { cabeEnColumnaInt } from '../../../../core/validation/enteroDeColumna'; // SCRUM-1379
import { Router } from 'express';
import { prisma } from '../../../../core/db/prisma';
import { requireRole } from '../../../../core/http/authMiddleware';
import { adminOnlyQuoteRequestField, seesAllJobs } from '../../../../core/http/roleCapabilities'; // SCRUM-2063 ④
import { BASE_URL } from '../../../../core/config/env';
import { normalizePhone } from '../../../../core/utils/utils';
import {
  DESCRIPCION_MAX, ZONA_MAX, generarLlaveDeEspera, juntarPendientes, mismaVentana, ventanaDelCuerpo,
} from '../../domain/listaDeEspera'; // SCRUM-2063 ④
import { clienteParaEspera } from '../../domain/clienteParaEspera'; // SCRUM-2063 ④
import { asegurarLlaveDeEspera } from '../../domain/llaveDeEspera'; // SCRUM-2063 ④

const router = Router();

// SCRUM-2063 · `espera_token` es la llave de la página del CLIENTE (`/espera/:token`): quien la tiene ve
// su solicitud. El panel no la necesita y no la recibe: se omite en la consulta (o no se pide, en las que
// llevan `select`), no se borra después.
// La única salida es `POST /:id/enlace-espera`, y sale DENTRO del enlace que copia el profesional.
const SIN_LLAVE_DEL_CLIENTE = { esperaToken: true } as const;

// SCRUM-2063 ④ · `mobile` también: es el número de WhatsApp del cliente, el del botón «Mandar enlace».
const CLIENTE_DE_LA_SOLICITUD = { select: { id: true, name: true, phone: true, mobile: true, email: true } } as const;

// SCRUM-2063 ④ · lo que la LISTA del panel recibe de cada solicitud, campo a campo (SCRUM-860: una lectura
// que acaba en una respuesta dice qué sirve). Es la fila entera MENOS la llave del cliente, con su cliente.
const FILA_DE_LA_LISTA = {
  id: true, merchantId: true, customerId: true, description: true, status: true, zone: true, source: true,
  visitaDesde: true, visitaHasta: true, visitaActualizadaAt: true,
  urgente: true, urgenteMotivo: true, urgenteMarcadoAt: true, createdAt: true,
  customer: CLIENTE_DE_LA_SOLICITUD,
} as const;

const TOPE_DE_LA_LISTA = 50;

// GET /admin/quote-requests?status=pending|all
router.get('/', async (req, res) => {
  try {
    const status = String(req.query.status || 'pending');

    // SCRUM-2063 ④ · «Pendientes» es la lista de espera: primero las urgentes, luego por la fecha
    // aproximada (las sin fecha al final) y luego por antigüedad. Son DOS consultas y no una porque
    // `urgente = false` y `null` cuentan igual («no es urgente») y un `orderBy` de Prisma no sabe juntarlos:
    // con uno solo, las `false` irían delante de las `null` aunque su fecha fuera más lejana. «Todas» y
    // «Completadas» siguen como hoy, la más reciente primero: son historial (firma SCRUM-1656 c.23793).
    let requests;
    if (status === 'pending') {
      const orden = [{ visitaDesde: { sort: 'asc', nulls: 'last' } }, { createdAt: 'asc' }, { id: 'asc' }] as const;
      const [urgentes, resto] = await Promise.all([
        prisma.quoteRequest.findMany({
          where: { merchantId: req.merchantId, status: 'pending', urgente: true },
          orderBy: [...orden],
          select: FILA_DE_LA_LISTA,
          take: TOPE_DE_LA_LISTA,
        }),
        prisma.quoteRequest.findMany({
          where: { merchantId: req.merchantId, status: 'pending', OR: [{ urgente: false }, { urgente: null }] },
          orderBy: [...orden],
          select: FILA_DE_LA_LISTA,
          take: TOPE_DE_LA_LISTA,
        }),
      ]);
      requests = juntarPendientes(urgentes, resto, TOPE_DE_LA_LISTA);
    } else {
      const where: any = { merchantId: req.merchantId };
      if (status !== 'all') where.status = status;
      requests = await prisma.quoteRequest.findMany({
        where,
        orderBy: { createdAt: 'desc' },
        select: FILA_DE_LA_LISTA,
        take: TOPE_DE_LA_LISTA,
      });
    }

    // MEDIA-1 (FASE 3): adjuntar las fotos (metadatos, sin bytes) de cada solicitud.
    // Attachment no es una relación FK (entityType/entityId genéricos) → fetch aparte.
    const ids = requests.map((r) => r.id);
    const atts = ids.length
      ? await prisma.attachment.findMany({
          where: { merchantId: req.merchantId, entityType: 'quote_request', entityId: { in: ids } },
          orderBy: { createdAt: 'asc' },
          select: { id: true, entityId: true, url: true, kind: true, mime: true },
        })
      : [];
    const byRequest = new Map<number, Array<{ id: number; url: string; kind: string; mime: string | null }>>();
    for (const a of atts) {
      const arr = byRequest.get(a.entityId) || [];
      arr.push({ id: a.id, url: a.url, kind: a.kind, mime: a.mime });
      byRequest.set(a.entityId, arr);
    }

    const withAttachments = requests.map((r) => ({ ...r, attachments: byRequest.get(r.id) || [] }));
    return res.json(withAttachments);
  } catch (err) {
    console.error('[GET /admin/quote-requests]', err);
    return res.status(500).json({ error: 'internal_error' });
  }
});

/**
 * POST /admin/quote-requests — SCRUM-2063 ④ · «Apuntar en espera» a mano.
 *
 * `{ nombre, movil, waOptOut?, descripcion, zona?, visitaDesde?, visitaHasta? }`. El cliente se reutiliza
 * por su móvil o se da de alta con el alta de siempre (`clienteParaEspera`). La solicitud nace en
 * `pending` (Parte L, sin estado nuevo) y CON su llave de espera, que no sale en la respuesta: el enlace
 * se pide aparte (`POST /:id/enlace-espera`). Al apuntar no se anota «fecha actualizada»: no ha cambiado.
 *
 * Solo admin (firma SCRUM-1656 c.23793, punto 4): es una ruta nueva y nace con el rol por defecto.
 * Los errores van como CÓDIGO; lo que la pantalla dice por cada uno está firmado (P43-P47).
 */
router.post('/', requireRole('admin'), async (req, res) => {
  try {
    const b = req.body || {};
    const nombre = typeof b.nombre === 'string' ? b.nombre.trim() : '';
    if (!nombre) return res.status(400).json({ error: 'nombre_requerido' });
    const movil = typeof b.movil === 'string' ? b.movil.trim() : '';
    if (!movil) return res.status(400).json({ error: 'movil_requerido' });
    if (!normalizePhone(movil)) return res.status(400).json({ error: 'movil_no_valido' });
    const descripcion = typeof b.descripcion === 'string' ? b.descripcion.trim() : '';
    if (!descripcion) return res.status(400).json({ error: 'descripcion_requerida' });
    if (descripcion.length > DESCRIPCION_MAX) return res.status(400).json({ error: 'descripcion_demasiado_larga' });
    if (b.zona !== undefined && b.zona !== null && typeof b.zona !== 'string') return res.status(400).json({ error: 'zona_no_valida' });
    const zona = typeof b.zona === 'string' && b.zona.trim() ? b.zona.trim() : null;
    if (zona && zona.length > ZONA_MAX) return res.status(400).json({ error: 'zona_no_valida' });
    if (b.waOptOut !== undefined && typeof b.waOptOut !== 'boolean') return res.status(400).json({ error: 'waoptout_no_valido' });
    const ventana = ventanaDelCuerpo({ visitaDesde: b.visitaDesde, visitaHasta: b.visitaHasta });
    if (!ventana.ok) return res.status(400).json({ error: ventana.error });

    const { customerId, reutilizado } = await clienteParaEspera(req.merchantId, { nombre, movil, waOptOut: b.waOptOut === true });

    const creada = await prisma.quoteRequest.create({
      data: {
        merchantId: req.merchantId,
        customerId,
        description: descripcion,
        status: 'pending',
        zone: zona,
        esperaToken: generarLlaveDeEspera(),
        ...(ventana.cambia ? { visitaDesde: ventana.desde, visitaHasta: ventana.hasta } : {}),
      },
      select: FILA_DE_LA_LISTA,
    });
    return res.status(201).json({ ...creada, attachments: [], clienteReutilizado: reutilizado });
  } catch (err: any) {
    if (err?.name === 'ZodError') return res.status(400).json({ error: 'validation_error', details: err.issues });
    console.error('[POST /admin/quote-requests]', err);
    return res.status(500).json({ error: 'internal_error' });
  }
});

// PATCH /admin/quote-requests/:id  { status?: 'read' | 'done' | 'pending', visitaDesde?, visitaHasta? }
//
// SCRUM-2063 ④ · la ventana de visita viaja por aquí. El técnico sigue pudiendo marcar la solicitud
// (está declarada en `adminRouteDeclarations.ts`); PONER FECHA es solo de admin (firma SCRUM-1656
// c.23793, punto 4): gate por CAMPO, `adminOnlyQuoteRequestField`, declarado en FIELD_LEVEL_ROLE_GATES
// (SCRUM-164), con el 403 de los demás gates por campo. «Fecha actualizada» se anota solo
// si la ventana CAMBIA: guardar la misma no le dice al cliente que algo se movió.
router.patch('/:id', async (req, res) => {
  try {
    const id = Number(req.params.id);
    if (!cabeEnColumnaInt(id)) return res.status(400).json({ error: 'invalid_id' });

    // Sólo los campos que lee esta ruta, y no el cuerpo entero: así el censo de SCRUM-1185 los ve.
    const pedida = { visitaDesde: req.body?.visitaDesde, visitaHasta: req.body?.visitaHasta };
    if (!seesAllJobs(req.userRole)) {
      const campoAdmin = adminOnlyQuoteRequestField(pedida);
      if (campoAdmin) return res.status(403).json({ error: 'forbidden', required_role: 'admin', field: campoAdmin });
    }

    const status = req.body?.status;
    const quiereEstado = status !== undefined;
    if (quiereEstado && !['read', 'done', 'pending'].includes(status)) {
      return res.status(400).json({ error: 'invalid_status' });
    }
    const ventana = ventanaDelCuerpo(pedida);
    if (!ventana.ok) return res.status(400).json({ error: ventana.error });
    // Sin nada que cambiar: el mismo 400 que daba antes de existir la ventana.
    if (!quiereEstado && !ventana.cambia) return res.status(400).json({ error: 'invalid_status' });

    const existing = await prisma.quoteRequest.findFirst({
      where: { id, merchantId: req.merchantId },
      select: { id: true, visitaDesde: true, visitaHasta: true },
    });
    if (!existing) return res.status(404).json({ error: 'not_found' });

    const data: Record<string, unknown> = {};
    if (quiereEstado) data.status = status;
    if (ventana.cambia && !mismaVentana(existing, ventana)) {
      data.visitaDesde = ventana.desde;
      data.visitaHasta = ventana.hasta;
      data.visitaActualizadaAt = new Date();
    }

    const updated = await prisma.quoteRequest.update({
      where: { id },
      data,
      omit: SIN_LLAVE_DEL_CLIENTE,
    });
    return res.json(updated);
  } catch (err) {
    console.error('[PATCH /admin/quote-requests/:id]', err);
    return res.status(500).json({ error: 'internal_error' });
  }
});

/**
 * POST /admin/quote-requests/:id/enlace-espera — SCRUM-2063 ④ · el enlace de `/espera/:token`.
 *
 * Devuelve `{ url }` y nada más: la llave sale del panel SOLO dentro del enlace que el profesional copia o
 * manda desde SU WhatsApp. Las solicitudes que llegaron por el bot o el portal no tienen llave, y se la pone
 * `asegurarLlaveDeEspera` (una sola vez, a prueba de dos peticiones a la vez; ver su cabecera).
 *
 * Solo admin (firma SCRUM-1656 c.23793, punto 4). POST y no GET: puede escribir.
 */
router.post('/:id/enlace-espera', requireRole('admin'), async (req, res) => {
  try {
    const id = Number(req.params.id);
    if (!cabeEnColumnaInt(id)) return res.status(400).json({ error: 'invalid_id' });

    const llave = await asegurarLlaveDeEspera(req.merchantId, id);
    if (!llave) return res.status(404).json({ error: 'not_found' });
    return res.json({ url: `${BASE_URL}/espera/${llave}` });
  } catch (err) {
    console.error('[POST /admin/quote-requests/:id/enlace-espera]', err);
    return res.status(500).json({ error: 'internal_error' });
  }
});

export default router;
