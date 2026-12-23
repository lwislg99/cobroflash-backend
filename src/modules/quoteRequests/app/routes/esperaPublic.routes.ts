// src/modules/quoteRequests/app/routes/esperaPublic.routes.ts — SCRUM-2063 paso ④ · `/espera/:token`.
//
// La página del CLIENTE que espera visita: sin sesión, autorizada SOLO por la llave de su solicitud
// (`quote_requests.espera_token`, 128 bits, una por solicitud; nunca la del portal, que enseña todo el
// historial). Montada en `app.ts` antes del parser global, con el suyo propio (las fotos viajan en base64).
//
// Lo que hace, y nada más:
//   · GET  /:token/datos    lo que ve el cliente (`vistaDelCliente`): solo lo suyo, sin precios ni puesto
//   · GET  /:token/fotos/:n la foto n.º n de SU solicitud, por POSICIÓN (nunca por id de adjunto)
//   · POST /:token/fotos    subir una foto: solo imagen (por contenido), tope de 10 contando las del bot
//   · POST /:token/urgente  marcar o desmarcar «urgente», con un motivo de 280 como mucho
//
// 🔴 Una llave que no existe y una mal formada dan el MISMO 404, y la mal formada no llega a la base.
// 🔴 YaQu no envía nada desde aquí (MVP sin avisos: los avisos son la fase 2, con plantilla y J6).
// 🔴 Todas llevan límite de peticiones por IP, como las demás rutas públicas.
// ⚠️ Lo que sube el cliente se queda al borrar al cliente: es el punto 1 de A18 de SCRUM-2063 (borrar un
//    cliente no borra los adjuntos de sus solicitudes), un STOP del fundador que NO se arregla aquí.
import { Router, Request, Response } from 'express';
import { prisma } from '../../../../core/db/prisma';
import { parseToken } from '../../../../core/utils/utils';
import { rateLimit } from '../../../../core/http/rateLimit';
import { cabeEnColumnaInt } from '../../../../core/validation/enteroDeColumna';
import { fotoDelCuerpo, FOTO_MIME_ALLOWLIST_PARTE } from '../../../jobs/domain/fotosDelParte';
import { fotoYaSubida } from '../../../jobs/domain/fotoDuplicada';
import { saveQuoteRequestPhoto } from '../../domain/attachment.service';
import {
  FOTOS_MAX_POR_SOLICITUD, esImagenDeVerdad, esLlaveDeEspera, urgenciaDelCuerpo, vistaDelCliente,
} from '../../domain/listaDeEspera';
import { documentNotFoundHtml } from '../../../../core/http/publicNotFound';
import { zonaDelMerchant } from '../../../../core/zonaDelMerchant';
import { paginaDeEspera } from './esperaPagina';
import { ESPERA_JS, cacheDelGuionDeEspera } from './esperaNavegador';
import { ESPERA_CSS, cacheDelEstiloDeEspera } from './esperaEstilo';

const router = Router();

// La pantalla (SCRUM-2063 ④ · pantalla): el guion y el CSS de la página, servidos desde 'self' con huella
// (`script-src 'self'`, `style-src 'self'`), como los de la firma del parte. Dos tramos de ruta que no casan
// con ninguna de las de abajo; `immutable` SOLO con la huella buena.
router.get('/js/espera.js', (req: Request, res: Response) => {
  res.setHeader('Content-Type', 'application/javascript; charset=utf-8');
  res.setHeader('Cache-Control', cacheDelGuionDeEspera(req.query?.v));
  return res.send(ESPERA_JS);
});
router.get('/css/espera.css', (req: Request, res: Response) => {
  res.setHeader('Content-Type', 'text/css; charset=utf-8');
  res.setHeader('Cache-Control', cacheDelEstiloDeEspera(req.query?.v));
  return res.send(ESPERA_CSS);
});

// Lectura: la página, sus datos y hasta 10 miniaturas por carga caben de sobra en 60 por minuto.
const lecturaLimiter = rateLimit({ scope: 'espera_lectura', max: 60, windowMs: 60_000 });
// Escritura: el mismo tope que la firma pública del parte.
const escrituraLimiter = rateLimit({ scope: 'espera_escritura', max: 20, windowMs: 60_000 });

/**
 * Lo que la PERSONA lee en los rechazos. Todos firmados por el orquestador por delegación del fundador,
 * SCRUM-1656 comentario 23793 (`docs/microcopy/2026-12-21-SCRUM-2063-lista-de-espera.md`).
 * `noDisponible` es el titular del aviso de `publicNotFound.ts` (P29), el mismo que ve quien abre un enlace
 * que no existe. El tope va LITERAL: lo firmado es la frase entera, y su test comprueba que el número casa.
 */
export const MENSAJES_DE_ESPERA = {
  noDisponible: 'Este enlace no corresponde a ningún documento activo.', // P29
  noSeSubio: 'No se ha podido subir la foto. Inténtalo de nuevo.', // P14
  tope: 'Has llegado al máximo de 10 fotos.', // P15
  soloFotos: 'Solo se pueden subir fotos.', // P16
  noSeGuardo: 'No se pudo guardar. Inténtalo de nuevo.', // P25
} as const;

/** P27, con el nombre del negocio. */
function yaAtendido(negocio: string): string {
  return `${negocio} ya ha atendido este aviso.`;
}

const DE_LA_SOLICITUD = {
  id: true, merchantId: true, description: true, status: true,
  visitaDesde: true, visitaHasta: true, visitaActualizadaAt: true, urgente: true, urgenteMotivo: true,
} as const;

/** La solicitud de esa llave, o `null`. Lo que no tiene forma de llave no consulta nada. */
async function solicitudDeLaLlave(crudo: unknown) {
  const llave = parseToken(crudo);
  if (!esLlaveDeEspera(llave)) return null;
  return prisma.quoteRequest.findUnique({ where: { esperaToken: llave }, select: DE_LA_SOLICITUD });
}

/**
 * Las fotos de la solicitud. `kind: 'photo'`: el audio del bot no es una foto. El comercio va como
 * argumento a la vista en cada llamada: cada lectura dice con qué `merchantId` filtra (SCRUM-243).
 */
function dondeEstanSusFotos(merchantId: number, quoteRequestId: number) {
  return { merchantId, entityType: 'quote_request', entityId: quoteRequestId, kind: 'photo' };
}

async function nombreDelNegocio(merchantId: number): Promise<string> {
  const m = await prisma.merchant.findUnique({ where: { id: merchantId }, select: { name: true, legalName: true } });
  return (m?.legalName || m?.name || '').trim();
}

// GET /espera/:token — la PÁGINA (SCRUM-2063 ④ · pantalla). Lo que pinta es `vistaDelCliente`, la misma
// que sirve `/datos`: lo que no está ahí no sale. Una llave que no existe y una mal formada dan la misma
// página de «no disponible» que los demás enlaces públicos (P29), y la mal formada no llega a la base.
router.get('/:token', lecturaLimiter, async (req: Request, res: Response) => {
  const noDisponible = () => res.status(404).setHeader('Content-Type', 'text/html; charset=utf-8').send(documentNotFoundHtml());
  try {
    const llave = parseToken(req.params.token);
    const fila = await solicitudDeLaLlave(llave);
    if (!fila || !esLlaveDeEspera(llave)) return noDisponible();
    const [negocio, fotos] = await Promise.all([
      prisma.merchant.findUnique({
        where: { id: fila.merchantId },
        select: { name: true, legalName: true, logoUrl: true, whatsappPhone: true, timezone: true },
      }),
      prisma.attachment.count({ where: dondeEstanSusFotos(fila.merchantId, fila.id) }),
    ]);
    if (!negocio) return noDisponible();
    const vista = vistaDelCliente(fila, negocio, fotos);
    res.setHeader('Content-Type', 'text/html; charset=utf-8');
    res.setHeader('Cache-Control', 'no-store');
    return res.send(paginaDeEspera(llave, vista, { ...MENSAJES_DE_ESPERA, yaAtendido: yaAtendido(vista.negocio.nombre) }, zonaDelMerchant(negocio)));
  } catch (err) {
    console.error('[GET /espera/:token]', err);
    // Como `/datos`: un fallo se le enseña con el mismo aviso que un enlace roto, pero con su 500.
    return res.status(500).setHeader('Content-Type', 'text/html; charset=utf-8').send(documentNotFoundHtml());
  }
});

// GET /espera/:token/datos — lo que ve el cliente.
router.get('/:token/datos', lecturaLimiter, async (req: Request, res: Response) => {
  try {
    const fila = await solicitudDeLaLlave(req.params.token);
    if (!fila) return res.status(404).json({ error: 'not_found', message: MENSAJES_DE_ESPERA.noDisponible });
    const [negocio, fotos] = await Promise.all([
      prisma.merchant.findUnique({
        where: { id: fila.merchantId },
        select: { name: true, legalName: true, logoUrl: true, whatsappPhone: true },
      }),
      prisma.attachment.count({ where: dondeEstanSusFotos(fila.merchantId, fila.id) }),
    ]);
    if (!negocio) return res.status(404).json({ error: 'not_found', message: MENSAJES_DE_ESPERA.noDisponible });
    res.setHeader('Cache-Control', 'no-store');
    return res.json(vistaDelCliente(fila, negocio, fotos));
  } catch (err) {
    console.error('[GET /espera/:token/datos]', err);
    // Como el recibo (`receipt.routes.ts`): un fallo se le enseña con el mismo aviso que un enlace roto.
    return res.status(500).json({ error: 'internal_error', message: MENSAJES_DE_ESPERA.noDisponible });
  }
});

// GET /espera/:token/fotos/:n — la n.º n (desde 1) de SU solicitud. El id del adjunto no se usa ni se enseña.
router.get('/:token/fotos/:n', lecturaLimiter, async (req: Request, res: Response) => {
  try {
    const n = Number(req.params.n);
    if (!cabeEnColumnaInt(n) || n < 1) return res.status(404).json({ error: 'not_found', message: MENSAJES_DE_ESPERA.noDisponible });
    const fila = await solicitudDeLaLlave(req.params.token);
    if (!fila) return res.status(404).json({ error: 'not_found', message: MENSAJES_DE_ESPERA.noDisponible });
    const foto = await prisma.attachment.findFirst({
      where: dondeEstanSusFotos(fila.merchantId, fila.id),
      orderBy: [{ createdAt: 'asc' }, { id: 'asc' }],
      skip: n - 1,
      select: { data: true, mime: true },
    });
    if (!foto?.data) return res.status(404).json({ error: 'not_found', message: MENSAJES_DE_ESPERA.noDisponible });
    // Solo se sirve con su tipo si es uno de la lista; si no, como descarga. Nunca algo que el navegador
    // pueda interpretar como página en este origen.
    const mime = foto.mime && FOTO_MIME_ALLOWLIST_PARTE.includes(foto.mime) ? foto.mime : 'application/octet-stream';
    res.setHeader('Content-Type', mime);
    if (mime === 'application/octet-stream') res.setHeader('Content-Disposition', 'attachment');
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Cache-Control', 'private, no-store');
    return res.send(Buffer.from(foto.data));
  } catch (err) {
    console.error('[GET /espera/:token/fotos/:n]', err);
    return res.status(500).json({ error: 'internal_error', message: MENSAJES_DE_ESPERA.noDisponible });
  }
});

// POST /espera/:token/fotos — `{ mime, data }` (base64 o data-URI). El navegador ya la manda reducida.
router.post('/:token/fotos', escrituraLimiter, async (req: Request, res: Response) => {
  try {
    const fila = await solicitudDeLaLlave(req.params.token);
    if (!fila) return res.status(404).json({ error: 'not_found', message: MENSAJES_DE_ESPERA.noDisponible });
    if (fila.status === 'done') {
      return res.status(409).json({ error: 'solicitud_cerrada', message: yaAtendido(await nombreDelNegocio(fila.merchantId)) });
    }

    // Las MISMAS reglas que las fotos del parte y del trabajo (mime de la lista, no vacía, techo técnico
    // de 5 MB); el texto que ve el cliente es el suyo, firmado, no el del panel.
    const foto = fotoDelCuerpo({ mime: req.body?.mime, data: req.body?.data });
    if (!foto.ok) {
      if (foto.status === 415) return res.status(415).json({ error: foto.error, message: MENSAJES_DE_ESPERA.soloFotos });
      if (foto.status === 413) return res.status(413).json({ error: foto.error, message: MENSAJES_DE_ESPERA.noSeSubio });
      return res.status(400).json({ error: foto.error, message: MENSAJES_DE_ESPERA.noSeSubio });
    }
    if (!esImagenDeVerdad(foto.buffer, foto.mime)) {
      return res.status(415).json({ error: 'no_es_imagen', message: MENSAJES_DE_ESPERA.soloFotos });
    }

    const yaEstan = await prisma.attachment.findMany({ where: dondeEstanSusFotos(fila.merchantId, fila.id), select: { id: true, data: true } });
    // La misma foto dos veces (el pulgar, la red que va y viene) no se guarda ni gasta plaza.
    if (fotoYaSubida(foto.buffer, yaEstan) !== null) return res.status(200).json({ fotos: yaEstan.length });
    if (yaEstan.length >= FOTOS_MAX_POR_SOLICITUD) {
      return res.status(409).json({ error: 'tope_de_fotos', message: MENSAJES_DE_ESPERA.tope });
    }

    await saveQuoteRequestPhoto({ merchantId: fila.merchantId, quoteRequestId: fila.id, buffer: foto.buffer, mime: foto.mime });
    return res.status(201).json({ fotos: yaEstan.length + 1 });
  } catch (err) {
    console.error('[POST /espera/:token/fotos]', err);
    return res.status(500).json({ error: 'internal_error', message: MENSAJES_DE_ESPERA.noSeSubio });
  }
});

// POST /espera/:token/urgente — `{ urgente: true|false, motivo? }`.
router.post('/:token/urgente', escrituraLimiter, async (req: Request, res: Response) => {
  try {
    const fila = await solicitudDeLaLlave(req.params.token);
    if (!fila) return res.status(404).json({ error: 'not_found', message: MENSAJES_DE_ESPERA.noDisponible });
    if (fila.status === 'done') {
      return res.status(409).json({ error: 'solicitud_cerrada', message: yaAtendido(await nombreDelNegocio(fila.merchantId)) });
    }
    const pedida = urgenciaDelCuerpo({ urgente: req.body?.urgente, motivo: req.body?.motivo });
    if (!pedida.ok) return res.status(400).json({ error: pedida.error, message: MENSAJES_DE_ESPERA.noSeGuardo });

    // `urgenteMarcadoAt` se anota en CADA cambio, también al desmarcar: es el rastro de cuándo dijo qué.
    const guardada = await prisma.quoteRequest.update({
      where: { id: fila.id },
      data: { urgente: pedida.urgente, urgenteMotivo: pedida.motivo, urgenteMarcadoAt: new Date() },
      select: { urgente: true, urgenteMotivo: true },
    });
    return res.json({ urgente: guardada.urgente, motivo: guardada.urgenteMotivo });
  } catch (err) {
    console.error('[POST /espera/:token/urgente]', err);
    return res.status(500).json({ error: 'internal_error', message: MENSAJES_DE_ESPERA.noSeGuardo });
  }
});

export default router;
