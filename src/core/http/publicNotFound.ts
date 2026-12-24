// Página "no encontrado" DIGNA para superficies públicas del cliente final.
// Master Parte N3: diseño digno SIEMPRE, jamás texto/JSON crudo; copy oficial:
// "Este enlace no corresponde a ningún documento activo."
// La usan las landings de pago/recibo y la de decisión cuando el id no existe.
//
// SCRUM-1646 (CSP paso 2, `style-src 'self'`) · EL CSS DE LAS TRES PÁGINAS, FUERA DEL HTML.
// Cada una llevaba su `<style>` en línea, y con la CSP APLICADA (paso 3) el navegador no lo pinta:
// la página saldría desnuda. Ahora cada hoja es una cadena CONSTANTE —las MISMAS reglas, en el MISMO
// orden, copiadas tal cual— servida desde el propio servidor en `/avisos/css/<hoja>.css` (`app.ts`)
// y enlazada en el MISMO sitio de la cabecera donde estaba el `<style>`. Tres hojas y no una, porque
// las tres páginas dan reglas DISTINTAS a `h1` y `p`: juntarlas cambiaría lo que se ve.
// Huella `?v=` = sha1 del contenido (SCRUM-274): `immutable` SÓLO si la huella cuadra.
// Ningún texto tocado (regla 39).
import { huellaDeContenido, CACHE_CON_HUELLA } from './huellaEstaticos';

export const AVISOS_CSS = {
  'documento-no-disponible': `
    body{margin:0;font-family:Inter,system-ui,-apple-system,sans-serif;background:#f6f7f5;color:#0f1c17;
         min-height:100vh;display:flex;align-items:center;justify-content:center;padding:24px}
    .card{background:#fff;border:1px solid #e7e9e5;border-radius:16px;max-width:420px;width:100%;
          padding:36px 28px;text-align:center;box-shadow:0 4px 12px -2px rgba(16,24,40,.08)}
    .icon{font-size:40px;line-height:1;margin-bottom:14px}
    h1{font-size:18px;margin:0 0 8px}
    p{font-size:14px;color:#6b756f;margin:0;line-height:1.5}
  `,
  'pagina-no-encontrada': `
    body{margin:0;font-family:Inter,system-ui,-apple-system,sans-serif;background:#f6f7f5;color:#0f1c17;
         min-height:100vh;display:flex;align-items:center;justify-content:center;padding:24px}
    .card{background:#fff;border:1px solid #e7e9e5;border-radius:16px;max-width:420px;width:100%;
          padding:36px 28px;text-align:center;box-shadow:0 4px 12px -2px rgba(16,24,40,.08)}
    .logo{display:inline-flex;align-items:center;gap:8px;font-weight:800;font-size:17px;margin-bottom:18px}
    .logo span{width:30px;height:30px;border-radius:50%;background:linear-gradient(135deg,#22c55e,#22d3ee);
          display:inline-flex;align-items:center;justify-content:center;color:#052e16;font-size:12px}
    h1{font-size:18px;margin:0 0 8px}
    p{font-size:14px;color:#6b756f;margin:0 0 20px;line-height:1.5}
    a.btn{display:inline-block;background:#16a34a;color:#fff;font-weight:700;font-size:14px;
          padding:11px 24px;border-radius:999px;text-decoration:none}
  `,
  'documento-en-registro': `
    body{margin:0;font-family:Inter,system-ui,-apple-system,sans-serif;background:#f6f7f5;color:#0f1c17;
         min-height:100vh;display:flex;align-items:center;justify-content:center;padding:24px}
    .card{background:#fff;border:1px solid #e7e9e5;border-radius:16px;max-width:420px;width:100%;
          padding:36px 28px;text-align:center;box-shadow:0 4px 12px -2px rgba(16,24,40,.08)}
    .icon{font-size:40px;line-height:1;margin-bottom:14px}
    h1{font-size:18px;margin:0;line-height:1.45}
  `,
} as const;

export type HojaDeAviso = keyof typeof AVISOS_CSS;

const HUELLAS_AVISOS = Object.fromEntries(
  Object.entries(AVISOS_CSS).map(([hoja, css]) => [hoja, huellaDeContenido(css)]),
) as Record<HojaDeAviso, string>;

/** La ruta que sirve cada hoja (sin huella). Relativa al propio servidor: `style-src 'self'`. */
export function rutaDeAviso(hoja: HojaDeAviso): string {
  return `/avisos/css/${hoja}.css`;
}

/** `Cache-Control` según la huella pedida: `immutable` sólo si cuadra; si no, revalidar siempre. */
export function cacheDelAviso(hoja: HojaDeAviso, pedida: unknown): string {
  return pedida === HUELLAS_AVISOS[hoja] ? CACHE_CON_HUELLA : 'no-cache';
}

function enlaceDeAviso(hoja: HojaDeAviso): string {
  return `<link rel="stylesheet" href="${rutaDeAviso(hoja)}?v=${HUELLAS_AVISOS[hoja]}"/>`;
}

export function documentNotFoundHtml(): string {
  return `<!doctype html>
<html lang="es">
<head>
  <meta charset="utf-8"/>
  <meta name="viewport" content="width=device-width, initial-scale=1"/>
  <meta name="robots" content="noindex"/>
  <title>Documento no disponible — YaQu</title>
  ${enlaceDeAviso('documento-no-disponible')}
</head>
<body>
  <div class="card">
    <div class="icon">📄</div>
    <h1>Este enlace no corresponde a ningún documento activo.</h1>
    <p>Si esperabas un presupuesto o un cobro, pide al profesional que te reenvíe el enlace.</p>
  </div>
</body>
</html>`;
}

// A6.5 — 404 GENÉRICO con marca para cualquier ruta desconocida visitada desde
// un navegador (el fallthrough de la API sigue devolviendo JSON a los clientes
// programáticos; ver app.ts). Nada de JSON crudo delante de una persona.
export function notFoundPageHtml(): string {
  return `<!doctype html>
<html lang="es">
<head>
  <meta charset="utf-8"/>
  <meta name="viewport" content="width=device-width, initial-scale=1"/>
  <meta name="robots" content="noindex"/>
  <title>Página no encontrada — YaQu</title>
  ${enlaceDeAviso('pagina-no-encontrada')}
</head>
<body>
  <div class="card">
    <div class="logo"><span>YQ</span>YaQu</div>
    <h1>Esta página no existe</h1>
    <p>Puede que el enlace esté mal escrito o que la página se haya movido.</p>
    <a class="btn" href="/">Ir al inicio</a>
  </div>
</body>
</html>`;
}

// SCRUM-206 · la factura existe pero todavía NO está registrada, así que no sale documento.
// PROCEDENCIA NO CONSTA (SCRUM-1652): la sesión lo dio por bueno el 30-jul-2026 y SCRUM-206 no tiene firma. El texto vive en
// portonDocumento.ts, que es el único sitio que decide el rechazo: la regla y su texto no se
// separan, para que nadie cambie uno creyendo que el otro le sigue.
//
// Ni «sellado», ni «huella», ni «VeriFactu», ni el error técnico: quien lee esto es el cliente
// de un fontanero (regla 26). Y NO es un 404 — el documento existe, solo no puede salir aún —,
// por eso es una página propia y no se reutiliza documentNotFoundHtml().
export function documentoEnRegistroHtml(copy: string): string {
  return `<!doctype html>
<html lang="es">
<head>
  <meta charset="utf-8"/>
  <meta name="viewport" content="width=device-width, initial-scale=1"/>
  <meta name="robots" content="noindex"/>
  <title>Factura en proceso — YaQu</title>
  ${enlaceDeAviso('documento-en-registro')}
</head>
<body>
  <div class="card">
    <div class="icon">⏳</div>
    <h1>${copy}</h1>
  </div>
</body>
</html>`;
}
