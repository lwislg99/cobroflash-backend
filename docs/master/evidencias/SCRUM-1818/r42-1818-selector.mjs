// SCRUM-1818 · r42 EN VIVO del selector de plan (tarjeta «Funnel de plataforma» de Informes), a 390 y 1280.
// yaqu.app sirve TODO (se mide lo desplegado de #3445/#3443), cuenta +qa. +qa no es dueña de plataforma:
// su GET /admin/metrics/platform-funnel real da 403 y la tarjeta no se pinta. Por eso ese GET se SUSTITUYE
// por el funnel de EJEMPLO de `scripts/capturas-1818b-selector-plan.mjs` (20 comercios inventados). Toda
// petición no-GET se responde dentro del navegador (409 falso) y NO sale a la red. No se pulsa nada.
// Control: con el GET REAL (sin sustituir) la tarjeta no está y no hay selector.
// Uso: node r42-1818-selector.mjs <dirSalida>   (cookie de C:/Users/Admin/.yaqu-qa-sesion.txt; no se imprime)
import { createRequire } from 'node:module';
import fs from 'node:fs';
const require = createRequire('D:/MILLONARIO/cobroFlash/cobroflash-backend/package.json');
const puppeteer = require('puppeteer-core');

const BASE = 'https://yaqu.app';
const CHROME = 'C:/Users/Admin/AppData/Local/ms-playwright/chromium-1223/chrome-win64/chrome.exe';
const linea = fs.readFileSync('C:/Users/Admin/.yaqu-qa-sesion.txt', 'utf8').trim();
const cookie = { name: linea.slice(0, linea.indexOf('=')), value: linea.slice(linea.indexOf('=') + 1) };
const SALIDA = process.argv[2] || '.';
fs.mkdirSync(SALIDA, { recursive: true });

// Los datos de EJEMPLO, copiados de scripts/capturas-1818b-selector-plan.mjs (S2).
const NOMBRES = ['Fontanería Soler', 'Electricidad Ruiz e Hijos S.L.', 'Climatización Levante', 'Reformas Hnos. García'];
const COMERCIOS = Array.from({ length: 20 }, (_, i) => ({
  id: 200 + i, name: i < NOMBRES.length ? NOMBRES[i] : `Comercio de prueba ${i + 1}`, registeredAt: '2026-11-01T10:00:00Z',
  acquisitionSource: i % 3 ? null : 'demo', plan: ['trial', 'pro', 'founding', 'equipo'][i % 4],
  quotes: 20 - i, sent: 12 - (i % 12), accepted: 6 - (i % 6), collectedCount: i % 3, collectedAmount: 1250.5 * (i % 3),
}));
const FUNNEL = { steps: { registered: 20, firstQuote: 14, sent: 11, accepted: 7, collected: 4 }, paidVia: {}, quoteCreatedVia: {}, bySource: [], merchants: COMERCIOS };

const MEDIR = (n) => {
  const filas = [...document.querySelectorAll('table tbody tr')]
    .filter((tr) => tr.querySelector('td') && /Comercio de prueba|Fontanería|Electricidad|Climatización|Reformas/.test(tr.textContent));
  const tr = n === 'ultima' ? filas[filas.length - 1] : filas[n - 1];
  const titulo = [...document.querySelectorAll('h3')].some((h) => /Funnel de plataforma/.test(h.textContent));
  if (!tr) return { titulo, filas: filas.length, fila: false };
  const sel = tr.querySelector('select');
  const btn = [...tr.querySelectorAll('button')].find((b) => b.textContent.trim() === 'Cambiar plan') || null;
  (btn || sel || tr).scrollIntoView({ block: 'center', inline: 'center', behavior: 'instant' });
  const caja = (el) => { if (!el) return null; const r = el.getBoundingClientRect(); return [Math.round(r.left), Math.round(r.top), Math.round(r.width), Math.round(r.height)]; };
  const enPantalla = (el) => { if (!el) return null; const r = el.getBoundingClientRect(); return r.left >= 0 && r.right <= window.innerWidth && r.top >= 0 && r.bottom <= window.innerHeight; };
  return {
    titulo, filas: filas.length, fila: true, nombre: tr.querySelector('td').textContent.trim(),
    selector: caja(sel), boton: caja(btn), selectorEnPantalla: enPantalla(sel), botonEnPantalla: enPantalla(btn),
    opciones: sel ? [...sel.options].map((o) => o.value) : null, aria: sel ? sel.getAttribute('aria-label') : null,
    botonDeshabilitado: btn ? btn.disabled : null,
    desborde: document.documentElement.scrollWidth > window.innerWidth, innerWidth: window.innerWidth,
    movil: window.matchMedia('(max-width:768px)').matches,
  };
};

async function escena({ ancho, alto, fila, sustituir }) {
  const browser = await puppeteer.launch({ executablePath: CHROME, headless: true, args: ['--no-first-run'] });
  const noGet = [], errores = [], funnelReal = [];
  try {
    const page = await browser.newPage();
    await page.setViewport({ width: ancho, height: alto });
    await page.setBypassServiceWorker(true);
    await page.setCookie({ ...cookie, domain: 'yaqu.app', path: '/', secure: true, httpOnly: true });
    page.on('pageerror', (e) => errores.push(String(e.message || e)));
    page.on('dialog', (d) => d.dismiss().catch(() => {}));
    page.on('response', (r) => { if (new URL(r.url()).pathname === '/admin/metrics/platform-funnel') funnelReal.push(r.status()); });
    await page.setRequestInterception(true);
    page.on('request', (req) => {
      const m = req.method();
      const u = new URL(req.url());
      if (m !== 'GET' && m !== 'HEAD' && m !== 'OPTIONS') {
        noGet.push(`${m} ${u.pathname}`);
        return req.respond({ status: 409, contentType: 'application/json', body: '{"error":"sonda_r42_sin_red"}' });
      }
      if (sustituir && u.host === 'yaqu.app' && u.pathname === '/admin/metrics/platform-funnel') {
        return req.respond({ status: 200, contentType: 'application/json', body: JSON.stringify(FUNNEL) });
      }
      return req.continue();
    });
    await page.goto(`${BASE}/dashboard/#reports`, { waitUntil: 'networkidle2', timeout: 60000 });
    if (sustituir) await page.waitForFunction("document.querySelectorAll('table tbody tr select').length > 5", { timeout: 20000 }).catch(() => {});
    else await new Promise((r) => setTimeout(r, 3000));
    const m = await page.evaluate(MEDIR, fila);
    await new Promise((r) => setTimeout(r, 200));
    const fichero = `r42-1818-${sustituir ? (fila === 1 ? 'primera' : 'ultima') : 'control-real'}-${ancho}.png`;
    await page.screenshot({ path: `${SALIDA}/${fichero}` });
    return { fichero, ancho, sustituido: sustituir, fila, ...m, errores, noGet, funnelRealStatus: funnelReal };
  } finally { await browser.close(); }
}

const r = [];
for (const [ancho, alto] of [[390, 844], [1280, 900]]) {
  r.push(await escena({ ancho, alto, fila: 1, sustituir: true }));
  r.push(await escena({ ancho, alto, fila: 'ultima', sustituir: true }));
  r.push(await escena({ ancho, alto, fila: 1, sustituir: false }));
}
fs.writeFileSync(`${SALIDA}/r42-1818-medida.json`, JSON.stringify(r, null, 2));
for (const x of r) console.log(JSON.stringify(x));
