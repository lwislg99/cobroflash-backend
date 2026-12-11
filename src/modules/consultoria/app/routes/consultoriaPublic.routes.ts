// src/modules/consultoria/app/routes/consultoriaPublic.routes.ts — SCRUM-2003
//
// POST /public/consultoria — EL FORMULARIO DE yaqu.app/consultoria/ LLEGA A ALGÚN SITIO.
//
// Ruta PÚBLICA, sin sesión: quien escribe es un visitante, no un profesional con cuenta. Por eso el
// orden de las puertas importa, y es éste:
//
//   1. límite por IP — ANTES de leer el cuerpo: probar el validador o la trampa también gasta cupo;
//   2. parser propio con tope de 16 KB (el global admite 2 MB, pensado para logos);
//   3. campo trampa — relleno = robot: se le contesta como a un éxito y no se entrega nada;
//   4. validación estricta (`validarSolicitud`): lista cerrada de campos con tope;
//   5. tope GLOBAL de entregas — `requestIpForLimit` toma la primera IP de X-Forwarded-For, que el
//      cliente puede inventarse, así que el tope por IP solo no impide inundar la entrega;
//   6. la entrega (`entregarSolicitud`), que hoy falla cerrada hasta que el fundador elija cómo.
//
// 🔴 NINGÚN DATO DEL FORMULARIO AL LOG. Lo único que se escribe es el MOTIVO de un fallo de entrega.
// Los errores de parseo tampoco se devuelven: el `jsonError` global haría eco del mensaje de
// `JSON.parse`, que lleva trozos del cuerpo.
//
// POR QUÉ UNA FÁBRICA DE MANEJADORES Y UN ROUTER DE MÓDULO: el router que se monta en `app.ts` es
// este de abajo, a la vista del censo de SCRUM-1185 (que sigue routers de módulo, no los creados
// dentro de una función). La fábrica existe para que el test monte LOS MISMOS manejadores con una
// entrega espía y sus propios topes, sin un segundo camino.
import express, { Router, type NextFunction, type Request, type RequestHandler, type ErrorRequestHandler, type Response } from 'express';
import { hitRateLimit, rateLimit, RESPUESTA_DEMASIADOS_INTENTOS } from '../../../../core/http/rateLimit';
import { caeEnLaTrampa, validarSolicitud } from '../../domain/solicitud';
import { entregarSolicitud, type EntregarSolicitud } from '../../domain/entrega';
import { TEXTOS_CONSULTORIA } from '../../domain/textos';

const UNA_HORA = 60 * 60_000;

interface OpcionesConsultoria {
  entregar?: EntregarSolicitud;
  /** Prefijo de los cubos del limitador. Los tests lo cambian para no compartir cupo. */
  ambito?: string;
  /** Peticiones por IP y hora (válidas o no). */
  maxPorIp?: number;
  /** Entregas por hora sumando todas las IP. */
  maxGlobal?: number;
}

/** La cadena entera de la ruta, en orden: límite por IP, parser, manejador y errores del parser. */
export function manejadoresConsultoria(opciones: OpcionesConsultoria = {}): Array<RequestHandler | ErrorRequestHandler> {
  const entregar = opciones.entregar ?? entregarSolicitud;
  const ambito = opciones.ambito ?? 'consultoria';
  const maxPorIp = opciones.maxPorIp ?? 5;
  const maxGlobal = opciones.maxGlobal ?? 30;

  // El limitador de la casa (el mismo 429 y el mismo texto que el login).
  const limitePorIp = rateLimit({ scope: `${ambito}:ip`, max: maxPorIp, windowMs: UNA_HORA });

  const recibir: RequestHandler = async (req: Request, res: Response) => {
    if (caeEnLaTrampa(req.body)) return res.json({ ok: true });

    const v = validarSolicitud(req.body);
    if (!v.ok) {
      return res.status(400).json({
        ok: false, error: 'peticion_invalida', campo: v.campo, motivo: v.motivo,
        message: TEXTOS_CONSULTORIA.invalida,
      });
    }

    if (hitRateLimit(`${ambito}:global`, maxGlobal, UNA_HORA)) {
      return res.status(429).json({
        error: RESPUESTA_DEMASIADOS_INTENTOS.error, message: RESPUESTA_DEMASIADOS_INTENTOS.message,
      });
    }

    let motivo: string;
    try {
      const r = await entregar(v.datos);
      if (r.entregada) return res.json({ ok: true });
      motivo = r.motivo;
    } catch {
      // La excepción NO se registra: su mensaje podría llevar los datos que se intentaban guardar.
      motivo = 'excepcion';
    }
    console.error('[consultoria]', JSON.stringify({ evento: 'no_entregada', motivo }));
    return res.status(503).json({
      ok: false, error: 'no_entregada', message: TEXTOS_CONSULTORIA.noEntregada,
    });
  };

  // Errores del parser propio: cuerpo demasiado grande o JSON roto. Sin eco del cuerpo.
  const erroresDelParser: ErrorRequestHandler = (err: { type?: string }, _req: Request, res: Response, next: NextFunction) => {
    if (err?.type === 'entity.too.large') {
      return res.status(413).json({
        ok: false, error: 'peticion_invalida', campo: null, motivo: 'cuerpo_grande',
        message: TEXTOS_CONSULTORIA.invalida,
      });
    }
    if (err?.type === 'entity.parse.failed') {
      return res.status(400).json({
        ok: false, error: 'peticion_invalida', campo: null, motivo: 'cuerpo',
        message: TEXTOS_CONSULTORIA.invalida,
      });
    }
    return next(err);
  };

  return [limitePorIp, express.json({ limit: '16kb' }), recibir, erroresDelParser];
}

const router = Router();
router.post('/', ...manejadoresConsultoria());

export default router;
