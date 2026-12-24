// src/core/http/rateLimit.ts — A11.2 (S3): rate-limit del magic link/login.
// Limitador en memoria por clave (IP o IP+email), con ventana FIJA, no deslizante (SCRUM-1964): se abre
// con el primer intento y, al vencer, la cuenta vuelve a cero sin recordar los anteriores. Por eso, a
// caballo de dos ventanas caben hasta el DOBLE MENOS UNO del tope (con tope 5, 9 intentos seguidos).
// Los contadores viven en la memoria del proceso: cada despliegue los vacía.
// Es un coste ACEPTADO, no un descuido; lo fija tests/scrum1964-la-ventana-es-fija.test.mjs.
// Suficiente para F1 (una instancia Railway); sin dependencias nuevas.
import type { Request, Response, NextFunction } from 'express';

type Bucket = { count: number; resetAt: number };
const buckets = new Map<string, Bucket>();

// Limpieza perezosa para que el Map no crezca sin límite
function sweep(now: number): void {
  if (buckets.size < 5000) return;
  for (const [k, b] of buckets) if (b.resetAt <= now) buckets.delete(k);
}

export function hitRateLimit(key: string, max: number, windowMs: number): boolean {
  const now = Date.now();
  sweep(now);
  const b = buckets.get(key);
  if (!b || b.resetAt <= now) {
    buckets.set(key, { count: 1, resetAt: now + windowMs });
    return false;
  }
  b.count += 1;
  return b.count > max;
}

export function requestIpForLimit(req: Request): string {
  const fwd = req.headers['x-forwarded-for'];
  const raw = Array.isArray(fwd) ? fwd[0] : (fwd || req.socket?.remoteAddress || '');
  return String(raw).split(',')[0].trim() || 'unknown';
}

/** El 429 de todos los limitadores. SCRUM-1894: exportado para que el tope por correo del código de
 *  acceso diga lo MISMO sin copiar el texto a mano. */
export const RESPUESTA_DEMASIADOS_INTENTOS = {
  error: 'too_many_requests',
  message: 'Demasiados intentos seguidos. Espera unos minutos y vuelve a intentarlo.',
} as const;

/** Middleware: máx `max` peticiones por `windowMs` por IP (+ email si viene). */
export function rateLimit(opts: { max: number; windowMs: number; scope: string; withEmail?: boolean }) {
  return (req: Request, res: Response, next: NextFunction) => {
    const email = opts.withEmail ? String(req.body?.email || '').toLowerCase().trim() : '';
    const key = `${opts.scope}:${requestIpForLimit(req)}${email ? `:${email}` : ''}`;
    if (hitRateLimit(key, opts.max, opts.windowMs)) {
      // 429 con copy humano — sin desvelar si el email existe (mismo principio del login)
      return res.status(429).json(RESPUESTA_DEMASIADOS_INTENTOS);
    }
    return next();
  };
}

