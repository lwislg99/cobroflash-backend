// src/modules/fiscal/verifactu/sif.certificado.ts — SCRUM-2192 · SIF-1 · S1-D · P1.
//
// EL CERTIFICADO, DEL ENTORNO A MEMORIA. Lo pone el fundador en dos variables SECRETAS del servicio
// y nadie más lo ve: aquí se lee, se comprueba que abre y se entrega como `OpcionesTls`. No se
// escribe nunca: ni a disco, ni a la traza, ni a un error.
//
// FALLA CERRADO: sin las dos variables, o si no abre, no hay certificado y quien llama no envía.

import tls from 'node:tls';
import type { OpcionesTls } from './sif.client';

/** El `.p12`/`.pfx` entero, en base64. */
export const VARIABLE_CERT_P12 = 'VERIFACTU_CERT_P12_BASE64';
/** La contraseña con la que se exportó ese `.p12`. */
export const VARIABLE_CERT_PASSWORD = 'VERIFACTU_CERT_P12_PASSWORD';

export type CertificadoLeido =
  | { ok: true; tls: OpcionesTls }
  | { ok: false; motivo: 'sin_certificado'; falta: string }
  | { ok: false; motivo: 'certificado_ilegible' }
  /** El `.p12` está cifrado con un algoritmo que OpenSSL 3 ya no abre: hay que volver a exportarlo. */
  | { ok: false; motivo: 'certificado_cifrado_antiguo' };

const BASE64 = /^[A-Za-z0-9+/]+={0,2}$/;

export function leerCertificadoDelEntorno(env: NodeJS.ProcessEnv = process.env): CertificadoLeido {
  const base64 = (env[VARIABLE_CERT_P12] ?? '').replace(/\s+/g, '');
  if (!base64) return { ok: false, motivo: 'sin_certificado', falta: VARIABLE_CERT_P12 };
  const passphrase = env[VARIABLE_CERT_PASSWORD] ?? '';
  if (!passphrase) return { ok: false, motivo: 'sin_certificado', falta: VARIABLE_CERT_PASSWORD };
  // `Buffer.from(…, 'base64')` no se queja de nada: se salta lo que no entiende.
  if (!BASE64.test(base64)) return { ok: false, motivo: 'certificado_ilegible' };

  const pfx = Buffer.from(base64, 'base64');
  try {
    tls.createSecureContext({ pfx, passphrase });
  } catch (e) {
    // El mensaje del error no sale de aquí: solo se mira para distinguir el caso que se arregla
    // volviendo a exportar el fichero.
    const antiguo = /unsupported/i.test(e instanceof Error ? e.message : '');
    return { ok: false, motivo: antiguo ? 'certificado_cifrado_antiguo' : 'certificado_ilegible' };
  }
  return { ok: true, tls: opacas(pfx, passphrase) };
}

/** Las opciones con sus valores NO enumerables: `console.log`, `JSON.stringify` o un `…spread` no los ven. */
function opacas(pfx: Buffer, passphrase: string): OpcionesTls {
  const o: OpcionesTls = {};
  Object.defineProperty(o, 'pfx', { value: pfx, enumerable: false });
  Object.defineProperty(o, 'passphrase', { value: passphrase, enumerable: false });
  return o;
}
