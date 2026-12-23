// src/modules/quoteRequests/app/routes/esperaEstilo.ts — SCRUM-2063 paso ④ · el CSS de `/espera/:token`.
//
// Cadena CONSTANTE servida por el router de `/espera` con huella (`style-src 'self'`), como el CSS de la
// firma del parte (`albaranFirmaEstilo.ts`, SCRUM-1723). Cero colores, sombras o fuentes nuevas: los
// valores son los tokens de `DESIGN.md` (sus nombres van en las variables de abajo), y el borde del campo
// es el de `public/tokens.css` (`--input-border`, «legible a pleno sol»).
//
// Para el pulgar y a pleno sol: una columna, objetivos de 44 px o más, contraste AA, anillo de foco
// visible y movimiento corto que se apaga con `prefers-reduced-motion`.
import { huellaDeContenido, CACHE_CON_HUELLA } from '../../../../core/http/huellaEstaticos';

export const ESPERA_CSS = `
  :root{
    --brand:#16a34a;--brand-hover:#15803d;--brand-tint:#ecfdf5;--brand-ink:#052e16;
    --ink:#0f1c17;--body:#3f4a45;--muted:#6b756f;--bg:#f6f7f5;--surface:#ffffff;--border:#e7e9e5;
    --danger:#dc2626;--input-border:#797e77;
    --shadow-reposo:0 1px 2px rgba(16,24,40,.04);
    --ring:0 0 0 3px rgba(34,197,94,.30);
  }
  *,*::before,*::after{box-sizing:border-box}
  [hidden]{display:none !important}
  body{margin:0;background:var(--bg);color:var(--body);
    font-family:'Inter',system-ui,-apple-system,sans-serif;font-size:.9375rem;line-height:1.55;
    -webkit-font-smoothing:antialiased;font-feature-settings:"cv11","ss01"}
  .espera{max-width:520px;margin:0 auto;padding:16px 16px 40px;display:flex;flex-direction:column;gap:16px}

  .espera-negocio{display:flex;align-items:center;gap:12px;padding:8px 4px 0}
  .espera-logo{max-height:44px;max-width:140px;object-fit:contain}
  .espera-inicial{width:44px;height:44px;border-radius:9999px;flex:none;display:flex;align-items:center;
    justify-content:center;background:var(--brand-tint);color:var(--brand-ink);font-weight:800;font-size:1.125rem}
  .espera-negocio-nombre{margin:0;font-weight:700;color:var(--ink);font-size:1rem;line-height:1.3;overflow-wrap:anywhere}

  .espera-tarjeta{background:var(--surface);border:1px solid var(--border);border-radius:16px;
    box-shadow:var(--shadow-reposo);padding:20px}
  .espera-titular{margin:0 0 4px;color:var(--ink);font-size:1.25rem;font-weight:700;line-height:1.2;letter-spacing:-.01em}
  .espera-sub{margin:0 0 16px;color:var(--muted)}
  .espera-atendido{margin:0 0 16px;padding:12px 14px;border-radius:12px;background:var(--brand-tint);color:var(--brand-ink);font-weight:600}

  .espera-visita{background:var(--brand-tint);border-radius:12px;padding:14px 16px;margin-bottom:20px}
  .espera-fecha{margin:0;color:var(--ink);font-size:1.0625rem;font-weight:700;line-height:1.35}
  .espera-fecha--sin{font-weight:600}
  .espera-nota{margin:6px 0 0;color:var(--body);font-size:.875rem}

  .espera-rotulo{display:block;margin:0 0 6px;color:var(--muted);font-size:.75rem;font-weight:600;
    letter-spacing:.04em;text-transform:uppercase;line-height:1.3}
  .espera-descripcion{margin:0;color:var(--ink);white-space:pre-wrap;overflow-wrap:anywhere}
  .espera-seccion{margin:0 0 12px;color:var(--ink);font-size:1rem;font-weight:600;line-height:1.35}

  .espera-fotos{list-style:none;margin:0 0 12px;padding:0;display:grid;gap:8px;
    grid-template-columns:repeat(auto-fill,minmax(96px,1fr))}
  .espera-fotos:empty{display:none}
  .espera-foto{display:block;aspect-ratio:1/1;border-radius:12px;overflow:hidden;border:1px solid var(--border);background:var(--bg)}
  .espera-foto img{display:block;width:100%;height:100%;object-fit:cover}

  .espera-boton{display:flex;align-items:center;justify-content:center;width:100%;min-height:48px;padding:12px 20px;
    border-radius:9999px;border:1px solid var(--border);background:var(--surface);color:var(--ink);
    font:inherit;font-weight:700;text-decoration:none;cursor:pointer;
    transition:background-color .15s ease,transform .15s ease}
  .espera-boton:hover{background:var(--bg)}
  .espera-boton--principal{background:var(--brand);border-color:var(--brand);color:var(--surface)}
  .espera-boton--principal:hover{background:var(--brand-hover);transform:translateY(-1px)}
  .espera-boton:disabled{opacity:.5;cursor:default;transform:none}
  .espera-boton--wa{margin-top:0}
  .espera-ayuda{margin:8px 0 0;color:var(--muted);font-size:.875rem;text-align:center}
  .espera-estado{margin:8px 0 0;min-height:1.4em;color:var(--body);font-size:.875rem;text-align:center}
  .espera-estado:empty{min-height:0;margin:0}
  .espera-estado.es-error{color:var(--danger);font-weight:600}

  .espera-urgencia{display:flex;flex-direction:column;gap:12px;margin:0}
  .espera-interruptor{display:flex;align-items:center;gap:12px;min-height:44px;cursor:pointer;color:var(--ink);font-weight:600}
  .espera-interruptor input{appearance:none;-webkit-appearance:none;flex:none;margin:0;width:44px;height:26px;border-radius:9999px;
    background:var(--muted);position:relative;cursor:pointer;transition:background-color .15s ease}
  .espera-interruptor input::after{content:"";position:absolute;top:3px;left:3px;width:20px;height:20px;border-radius:9999px;
    background:var(--surface);box-shadow:var(--shadow-reposo);transition:transform .15s ease}
  .espera-interruptor input:checked{background:var(--brand)}
  .espera-interruptor input:checked::after{transform:translateX(18px)}
  .espera-interruptor input:disabled{opacity:.5;cursor:default}
  .espera-motivo textarea{width:100%;min-height:88px;padding:11px 13px;border:1.5px solid var(--input-border);border-radius:12px;
    background:var(--surface);color:var(--ink);font:inherit;resize:vertical}
  .espera-motivo textarea::placeholder{color:var(--muted)}
  .espera-motivo textarea:focus{border-color:var(--brand)}
  .espera-contador{margin:4px 0 0;color:var(--muted);font-size:.75rem;text-align:right;font-variant-numeric:tabular-nums}

  .espera-pie{text-align:center;font-size:.875rem}
  .espera-pie a{display:inline-flex;align-items:center;min-height:44px;padding:0 12px;border-radius:9999px;color:var(--muted)}
  .espera-pie a:hover{color:var(--ink)}

  :focus-visible{outline:none;box-shadow:var(--ring)}
  .espera-motivo textarea:focus-visible{box-shadow:var(--ring)}

  @media (min-width:720px){
    .espera{padding-top:32px}
    .espera-fotos{grid-template-columns:repeat(5,1fr)}
  }
  @media (prefers-reduced-motion:reduce){
    *,*::before,*::after{transition:none !important}
    .espera-boton--principal:hover{transform:none}
  }
`;

/** Huella del CSS: cambia si y sólo si cambia el contenido. */
export const HUELLA_ESPERA_CSS = huellaDeContenido(ESPERA_CSS);

/** El `href` que pinta la página. Relativo al propio servidor: `style-src 'self'`. */
export const HREF_ESPERA_CSS = `/espera/css/espera.css?v=${HUELLA_ESPERA_CSS}`;

/** `Cache-Control` según la huella pedida: `immutable` sólo si cuadra; si no, revalidar siempre. */
export function cacheDelEstiloDeEspera(pedida: unknown): string {
  return pedida === HUELLA_ESPERA_CSS ? CACHE_CON_HUELLA : 'no-cache';
}
