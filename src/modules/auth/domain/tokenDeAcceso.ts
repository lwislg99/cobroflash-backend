// src/modules/auth/domain/tokenDeAcceso.ts — SCRUM-2021b · QUÉ SE GUARDA DE UN TOKEN DE ACCESO.
//
// `auth_sessions.token` guarda la HUELLA del token (SHA-256), no el token. El token solo lo tiene quien lo
// recibió: la cookie de la sesión o el enlace del correo. La columna es la misma; no hay cambio de esquema.
//
// Dos generaciones a la vez, y el token dice de cuál es, así que siempre basta UNA consulta:
//   · `y2_…`  → se busca por su huella, `h2:…`;
//   · lo de antes de este cambio → se busca tal cual, hasta que caduque (30 días las sesiones, 7 las
//     invitaciones, 15 minutos los enlaces de acceso). Nadie tiene que volver a entrar.
// Lo que tiene forma de huella no es un token: no se busca.
import crypto from 'node:crypto';

const PREFIJO_TOKEN = 'y2_';
const PREFIJO_HUELLA = 'h2:';

/** 256 bits al azar: por eso basta SHA-256 y no hace falta un hash lento. */
function generarToken(): string {
  return PREFIJO_TOKEN + crypto.randomBytes(32).toString('hex');
}

/** El valor de la columna para este token, al escribir y al buscar. `null` = no es un token. */
export function valorGuardado(token: string): string | null {
  if (!token || token.startsWith(PREFIJO_HUELLA)) return null;
  if (!token.startsWith(PREFIJO_TOKEN)) return token;
  return PREFIJO_HUELLA + crypto.createHash('sha256').update(token).digest('hex');
}

/** Un token recién hecho y lo que se guarda de él. */
export function tokenNuevo(): { token: string; guardado: string } {
  const token = generarToken();
  return { token, guardado: valorGuardado(token) as string };
}
