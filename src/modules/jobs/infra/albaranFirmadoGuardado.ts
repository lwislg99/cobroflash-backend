// src/modules/jobs/infra/albaranFirmadoGuardado.ts — SCRUM-1762aq · EL ALBARÁN FIRMADO SE GUARDA COMO SE FIRMÓ.
//
// En el volumen, como las facturas: el disco del servidor se vacía en cada despliegue y el papel se rehacía con los
// datos de la empresa de ese día. A diferencia de la factura, aquí nada falla cerrado: si no se puede guardar, el papel
// se entrega igual y queda en el log. En el log, sólo ids: ni nombres ni rutas.
import fs from 'fs';
import path from 'path';
import crypto from 'crypto';

/** A partir de cuánto después de firmar un papel ya no es el del momento de la firma. */
const REHECHO_DESDE_MS = 60 * 60 * 1000;

/**
 * ¿El papel guardado con ese nombre es de este albarán? Sólo si se escribió después de crearse la fila y de firmarse:
 * la demo repite números, y uno anterior es de otro. Un segundo de margen, por si el disco redondea la hora.
 */
export function guardadoDeEste(ruta: string, a: { createdAt: Date; firmadoAt: Date | null }): boolean {
  const desde = Math.max(a.createdAt.getTime(), a.firmadoAt?.getTime() ?? 0);
  try {
    return fs.statSync(ruta).mtimeMs >= desde - 1000;
  } catch { return false; } // no está, o no se puede mirar
}

/**
 * Pasa el PDF recién hecho (`temporal`) a su sitio fijo. Copia con otro nombre y renombra: en `definitivo` sólo aparece
 * entero. Devuelve `false` si no se ha podido, y entonces `temporal` sigue ahí para servirlo.
 *
 * Sin `pisar`, si otra petición lo guardó mientras tanto, vale el suyo: el primero es el que queda. Se mira y se
 * renombra sin soltar el hilo, y con un volumen sólo hay un proceso.
 */
export async function guardarAlbaranFirmado(p: {
  temporal: string; definitivo: string; pisar: boolean;
  albaranId: number; merchantId: number; createdAt: Date; firmadoAt: Date | null;
}): Promise<boolean> {
  const copia = `${p.definitivo}.${crypto.randomUUID()}.tmp`;
  const quien = `albaran=${p.albaranId} merchant=${p.merchantId}`;
  try {
    await fs.promises.mkdir(path.dirname(p.definitivo), { recursive: true });
    await fs.promises.copyFile(p.temporal, copia);
    if (p.pisar || !guardadoDeEste(p.definitivo, p)) {
      fs.renameSync(copia, p.definitivo);
      if (!p.firmadoAt || Date.now() - p.firmadoAt.getTime() > REHECHO_DESDE_MS) {
        console.warn(`[albaran-firmado] rehecho después de firmar, con los datos de hoy: ${quien}`);
      }
    }
  } catch (e: any) {
    console.error(`[albaran-firmado] NO se ha podido guardar (${e?.code || 'sin código'}): ${quien}`);
    await fs.promises.rm(copia, { force: true }).catch(() => {});
    return false;
  }
  await fs.promises.rm(copia, { force: true }).catch(() => {});
  await fs.promises.rm(p.temporal, { force: true }).catch(() => {});
  return true;
}

/** Quita del disco el PDF que `ensureAlbaranPdf` hizo para una sola vez. El guardado no lo toca. */
export async function soltarPdfDeUnSoloUso(pdf: { diskPath: string; deUnSoloUso: boolean } | void): Promise<void> {
  if (pdf?.deUnSoloUso) await fs.promises.rm(pdf.diskPath, { force: true }).catch(() => {});
}
