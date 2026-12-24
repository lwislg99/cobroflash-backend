// src/modules/quotes/app/routes/fotosDelPresupuesto.routes.ts — SCRUM-1981 (a) · fotos del PRESUPUESTO.
//
// Fichero PROPIO y no dentro de `quotesAdmin.routes.ts`: aquel importa la emisión de facturas (facturar
// desde presupuesto) y estas rutas no tienen nada que ver con ella. Montado en `/admin/quotes` con
// `mountAdmin` (auth, `req.merchantId` y la red fail-closed de SCRUM-55), junto al de siempre.
//
// La puerta es la de la ficha (`puedeVerElPresupuesto`, SCRUM-1403): quien no lo ve recibe 404, igual que
// si no existiera. Calco de `POST/DELETE /admin/jobs/:id/fotos` (SCRUM-1974).
import { Router } from 'express';
import { prisma } from '../../../../core/db/prisma';
import { cabeEnColumnaInt } from '../../../../core/validation/enteroDeColumna';
import { quienPideDe } from '../../../../core/documentos/accesoALaFactura';
import { puedeVerElPresupuesto } from '../../../../core/documentos/accesoAlPresupuesto';
import { fotoDelCuerpo } from '../../../jobs/domain/fotosDelParte';
import { fotoYaSubida } from '../../../jobs/domain/fotoDuplicada';
import {
  FOTOS_MAX_POR_PRESUPUESTO,
  MENSAJES_FOTOS_DEL_PRESUPUESTO,
  presupuestoAdmiteFotos,
} from '../../domain/fotosDelPresupuesto';
import {
  MENSAJE_FOTOS_QUE_NO_VALEN,
  conLaMarcaDeFotos,
  fotosValenParaElPdf,
  pideFotosEnElPdf,
} from '../../domain/fotosEnElPdf'; // SCRUM-1999

const router = Router();

type Presupuesto = { id: number; status: string; docFields?: unknown };
type Encontrado = { ok: true; quote: Presupuesto } | { ok: false; status: number };

async function findPresupuesto(req: any): Promise<Encontrado> {
  const id = Number(req.params.id);
  if (!cabeEnColumnaInt(id)) return { ok: false, status: 400 };
  if (!(await puedeVerElPresupuesto(quienPideDe(req), id))) return { ok: false, status: 404 };
  const quote = await prisma.quote.findFirst({ where: { id, merchantId: req.merchantId }, select: { id: true, status: true, docFields: true } });
  return quote ? { ok: true, quote } : { ok: false, status: 404 };
}

function noEncontrado(res: any, status: number) {
  return res.status(status).json({ error: status === 400 ? 'invalid_id' : 'not_found' });
}

// SCRUM-1999 · el mismo 409 para poner la marca y para subir una foto con la marca puesta: nunca un PDF al que
// le falten fotos sin que el profesional lo sepa.
function noValen(res: any) {
  return res.status(409).json({ error: 'fotos_no_valen_para_pdf', message: MENSAJE_FOTOS_QUE_NO_VALEN });
}

/**
 * Las fotos del presupuesto, en orden de subida, y si admite cambios. Los bytes se leen para saber si valen
 * para el PDF (SCRUM-1999), pero no salen de aquí.
 */
async function fotosDelPresupuesto(merchantId: number, quote: Presupuesto) {
  const leidas = await prisma.attachment.findMany({
    where: { merchantId, entityType: 'quote', entityId: quote.id },
    select: { id: true, url: true, mime: true, texto: true, createdAt: true, data: true },
    orderBy: { createdAt: 'asc' },
  });
  return {
    editable: presupuestoAdmiteFotos(quote.status),
    enElPdf: pideFotosEnElPdf(quote.docFields),
    valenParaElPdf: fotosValenParaElPdf(leidas),
    fotos: leidas.map(({ data: _data, ...foto }) => foto),
  };
}

// GET /admin/quotes/:id/fotos
router.get('/:id/fotos', async (req, res) => {
  try {
    const found = await findPresupuesto(req);
    if (!found.ok) return noEncontrado(res, found.status);
    return res.json(await fotosDelPresupuesto(req.merchantId!, found.quote));
  } catch (err: any) {
    console.error('[GET /admin/quotes/:id/fotos]', err?.message || err);
    return res.status(500).json({ error: 'internal_error' });
  }
});

// POST /admin/quotes/:id/fotos — { mime, data, texto? }
router.post('/:id/fotos', async (req, res) => {
  try {
    const found = await findPresupuesto(req);
    if (!found.ok) return noEncontrado(res, found.status);
    const { quote } = found;
    if (!presupuestoAdmiteFotos(quote.status)) return res.status(409).json({ error: 'presupuesto_congelado' });
    // Los tres campos, nombrados AQUÍ: lo que la ruta lee del cuerpo se ve en la ruta (sonda de SCRUM-1185).
    const foto = fotoDelCuerpo({ mime: req.body?.mime, data: req.body?.data, texto: req.body?.texto });
    if (!foto.ok) {
      return res.status(foto.status).json(foto.message ? { error: foto.error, message: foto.message } : { error: foto.error });
    }
    const yaEstan = await prisma.attachment.findMany({
      where: { merchantId: req.merchantId, entityType: 'quote', entityId: quote.id },
      select: { id: true, data: true },
    });
    const duplicada = fotoYaSubida(foto.buffer, yaEstan);
    if (duplicada !== null) {
      return res.json({ ok: true, already: true, attachmentId: duplicada, url: `/admin/attachments/${duplicada}` });
    }
    if (yaEstan.length >= FOTOS_MAX_POR_PRESUPUESTO) {
      return res.status(409).json({ error: 'max_fotos', message: MENSAJES_FOTOS_DEL_PRESUPUESTO.tope });
    }
    if (pideFotosEnElPdf(quote.docFields) && !fotosValenParaElPdf([...yaEstan, { data: foto.buffer }])) return noValen(res);
    const att = await prisma.attachment.create({
      data: {
        merchantId: req.merchantId!,
        entityType: 'quote',
        entityId: quote.id,
        kind: 'photo',
        url: '',
        data: new Uint8Array(foto.buffer),
        mime: foto.mime,
        sizeBytes: foto.buffer.length,
        texto: foto.texto,
      },
      select: { id: true },
    });
    await prisma.attachment.update({ where: { id: att.id }, data: { url: `/admin/attachments/${att.id}` } });
    return res.status(201).json({ ok: true, attachmentId: att.id, url: `/admin/attachments/${att.id}` });
  } catch (err: any) {
    console.error('[POST /admin/quotes/:id/fotos]', err?.message || err);
    return res.status(500).json({ error: 'internal_error' });
  }
});

// PUT /admin/quotes/:id/fotos/en-el-pdf — { fotos: boolean } · SCRUM-1999: pone o quita la marca.
router.put('/:id/fotos/en-el-pdf', async (req, res) => {
  try {
    const found = await findPresupuesto(req);
    if (!found.ok) return noEncontrado(res, found.status);
    const { quote } = found;
    if (!presupuestoAdmiteFotos(quote.status)) return res.status(409).json({ error: 'presupuesto_congelado' });
    const fotos = req.body?.fotos;
    if (typeof fotos !== 'boolean') return res.status(400).json({ error: 'marca_no_valida' });
    if (fotos) {
      const subidas = await prisma.attachment.findMany({
        where: { merchantId: req.merchantId, entityType: 'quote', entityId: quote.id },
        select: { data: true },
      });
      if (!fotosValenParaElPdf(subidas)) return noValen(res);
    }
    // La condición va EN la escritura: si el cliente acepta entre la lectura y aquí, no cambia lo que aceptó.
    const r = await prisma.quote.updateMany({
      where: { id: quote.id, merchantId: req.merchantId, status: { not: 'accepted' }, acceptedAt: null },
      data: { docFields: conLaMarcaDeFotos(quote.docFields, fotos) as any },
    });
    if (r.count === 0) return res.status(409).json({ error: 'presupuesto_congelado' });
    return res.json({ ok: true, enElPdf: fotos });
  } catch (err: any) {
    console.error('[PUT /admin/quotes/:id/fotos/en-el-pdf]', err?.message || err);
    return res.status(500).json({ error: 'internal_error' });
  }
});

// DELETE /admin/quotes/:id/fotos/:fotoId — devuelve las que quedan, para repintar.
router.delete('/:id/fotos/:fotoId', async (req, res) => {
  try {
    const found = await findPresupuesto(req);
    if (!found.ok) return noEncontrado(res, found.status);
    const { quote } = found;
    if (!presupuestoAdmiteFotos(quote.status)) return res.status(409).json({ error: 'presupuesto_congelado' });
    const fotoId = Number(req.params.fotoId);
    if (!cabeEnColumnaInt(fotoId)) return res.status(400).json({ error: 'invalid_id' });
    const r = await prisma.attachment.deleteMany({
      where: { id: fotoId, merchantId: req.merchantId, entityType: 'quote', entityId: quote.id },
    });
    if (r.count === 0) return res.status(404).json({ error: 'not_found' });
    return res.json(await fotosDelPresupuesto(req.merchantId!, quote));
  } catch (err: any) {
    console.error('[DELETE /admin/quotes/:id/fotos/:fotoId]', err?.message || err);
    return res.status(500).json({ error: 'internal_error' });
  }
});

export default router;
