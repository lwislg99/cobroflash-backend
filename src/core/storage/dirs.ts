import fs from 'fs';
import path from 'path';

// SCRUM-72 (seguridad/RGPD): los PDFs de FACTURA y de PRESUPUESTO viven FUERA de `public/`
// (mismo patrón que SCRUM-48 con los albaranes). Bajo `public/` los servía el estático —
// tanto el mount /invoices como el general de app.ts — y los números de factura son
// enumerables (2026-CF-001, -002…): cualquiera podía descargar documentos ajenos sin login.
// Llevan NIF del emisor, datos del cliente e importes. Se sirven SOLO por los endpoints
// autenticados GET /admin/invoices/:id/pdf y GET /admin/quotes/:id/pdf (auth + tenancy).
// SCRUM-665e: en producción los PDF de factura viven en el volumen de Railway (montado en /data).
function raizDeFacturas(): string {
  const volumen = process.env.RAILWAY_VOLUME_MOUNT_PATH;
  if (volumen) return path.join(volumen, 'invoices');
  if (process.env.NODE_ENV === 'production') {
    throw new Error('[SCRUM-665e] Falta RAILWAY_VOLUME_MOUNT_PATH: sin volumen, los PDF de factura irían a disco efímero. Arranque abortado.');
  }
  return path.join(process.cwd(), 'storage', 'invoices');
}
export const invoicesDir = raizDeFacturas();
// SCRUM-96 (seguridad/RGPD): outboxDir vivía DENTRO de `public/` — los .eml de fallback
// (email completo + PDF adjunto en base64, nombre enumerable: quote-1.eml, invoice-2026-CF-
// 001.eml) quedaban servidos sin auth por express.static(public/). Mismo patrón que SCRUM-72
// (invoices) y SCRUM-48 (albaranes): fuera de `public/`, el mount HTTP se gatea aparte (app.ts).
export const outboxDir = path.join(process.cwd(), 'storage', 'outbox');
// SCRUM-48: los PDFs de albarán viven FUERA de `public/` (llevan nombre del cliente,
// dirección de la obra y firma manuscrita = datos personales). Bajo `public/` los servía
// el estático general (app.ts) aunque no hubiera un mount /albaranes dedicado. Se sirven
// SOLO por GET /admin/albaranes/:id/pdf (auth + tenancy), leyendo de aquí con sendFile.
export const albaranesDir = path.join(process.cwd(), 'storage', 'albaranes');
// SCRUM-1762aq: el FIRMADO se guarda en el volumen, en su propia carpeta; `albaranesDir` queda para los de un solo uso.
// Sin volumen, la de siempre.
export const albaranesFirmadosDir = process.env.RAILWAY_VOLUME_MOUNT_PATH
  ? path.join(process.env.RAILWAY_VOLUME_MOUNT_PATH, 'albaranes')
  : albaranesDir;

fs.mkdirSync(invoicesDir, { recursive: true });
fs.mkdirSync(outboxDir, { recursive: true });
fs.mkdirSync(albaranesDir, { recursive: true });
// `albaranesFirmadosDir` NO se crea aquí: lo hace quien guarda (`albaranFirmadoGuardado.ts`). Si falla, no tumba el arranque.
