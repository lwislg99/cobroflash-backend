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
 * Pasa el PDF recién hecho (`temporal`) a su sitio fijo. Copia con otro nombre y renombra: en `definitivo` sólo aparece
 * entero. Devuelve `false` si no se ha podido, y entonces `temporal` sigue ahí para servirlo.
 *
 * Sin `pisar`, si otra petición lo guardó mientras tanto, vale el suyo: el primero es el que queda. Se mira y se
 * renombra sin soltar el hilo, y con un volumen sólo hay un proceso.
 */
export async function guardarAlbaranFirmado(p: {
  temporal: string; definitivo: string; pisar: boolean;
  albaranId: number; merchantId: number; firmadoAt: Date | null;
}): Promise<boolean> {
  const copia = `${p.definitivo}.${crypto.randomUUID()}.tmp`;
  const quien = `albaran=${p.albaranId} merchant=${p.merchantId}`;
  try {
    await fs.promises.mkdir(path.dirname(p.definitivo), { recursive: true });
    await fs.promises.copyFile(p.temporal, copia);
    if (p.pisar || !fs.existsSync(p.definitivo)) {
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
