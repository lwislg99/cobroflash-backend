// SCRUM-2014e (S2) · BANCO: la pestaña «Facturas» de un trabajo SIN facturas. Mismo banco para antes y después.
// yaqu.app, cuenta QA (merchant 46). Solo GET: todo lo demás se ABORTA y se cuenta. Chrome sin --force-color-profile.
// Uso: node banco-facturas-vacia.mjs <salida> <jobId> [--arbol <carpeta>]
import { createRequire } from 'node:module';
import fs from 'node:fs';
import path from 'node:path';

const require = createRequire('C:/Users/Admin/AppData/Local/npm-cache/_npx/e41f203b7505f1fb/node_modules/');
const { chromium } = require('playwright-core');

const OUT = process.argv[2];
const JOB = Number(process.argv[3]);
const iArbol = process.argv.indexOf('--arbol');
const ARBOL = iArbol > 0 ? process.argv[iArbol + 1] : null;
if (!OUT || !Number.isInteger(JOB)) { console.error('uso: <salida> <jobId> [--arbol <carpeta>]'); process.exit(3); }
fs.mkdirSync(OUT, { recursive: true });
const cookie = fs.readFileSync('C:/Users/Admin/.yaqu-qa-sesion.txt', 'utf8').trim().replace(/^pf_session=/, '').split(';')[0];
const TIPOS = { '.js': 'application/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8' };
const PASADAS = [{ clave: '390', w: 390, h: 844, movil: true }, { clave: '1280', w: 1280, h: 800, movil: false }];
const medida = { modo: ARBOL ? 'despues' : 'antes', arbol: ARBOL, job: JOB, cuando: new Date().toISOString(), pasadas: {} };
let abortadas = 0; const cuales = new Set(); let servidas = 0;
const browser = await chromium.launch({ ignoreDefaultArgs: ['--force-color-profile=srgb'] });
try {
  for (const p of PASADAS) {
    const ctx = await browser.newContext({ viewport: { width: p.w, height: p.h }, deviceScaleFactor: p.movil ? 2 : 1, isMobile: p.movil, hasTouch: p.movil, serviceWorkers: 'block', locale: 'es-ES', timezoneId: 'Europe/Madrid' });
    await ctx.addCookies([{ name: 'pf_session', value: cookie, domain: 'yaqu.app', path: '/', secure: true, httpOnly: true }]);
    const page = await ctx.newPage();
    await page.route('**/*', async (route) => {
      const req = route.request();
      if (req.method() !== 'GET') { abortadas++; cuales.add(`${req.method()} ${new URL(req.url()).pathname}`); return route.abort(); }
      const u = new URL(req.url());
      if (ARBOL && u.hostname === 'yaqu.app' && /^\/dashboard\/(js|css)\/[\w.-]+\.(js|css)$/.test(u.pathname)) {
        const f = path.join(ARBOL, 'public', u.pathname);
        if (fs.existsSync(f)) { servidas++; return route.fulfill({ status: 200, contentType: TIPOS[path.extname(f)], body: fs.readFileSync(f) }); }
      }
      return route.continue();
    });
    const errores = []; page.on('pageerror', (e) => errores.push(String(e.message || e)));
    await page.goto(`https://yaqu.app/dashboard/#jobs-detail/${JOB}`, { waitUntil: 'networkidle' });
    await page.waitForSelector('.detail-pestanas [role="tab"]', { timeout: 20000 });
    await page.waitForTimeout(500);
    const pulsada = await page.evaluate(() => {
      const b = [...document.querySelectorAll('.detail-pestanas [role="tab"]')].find((x) => x.textContent.trim() === 'Facturas');
      if (!b) return false; b.click(); return true;
    });
    await page.waitForTimeout(300);
    const m = await page.evaluate(() => {
      const sec = document.querySelector('[data-seccion="facturas"]');
      const se = document.scrollingElement;
      if (!sec) return { seccion: false, paginaDesborda: se.scrollWidth > innerWidth };
      const r = sec.getBoundingClientRect();
      const hijos = [...sec.children].map((c) => ({ tag: c.tagName, clase: c.className, texto: c.textContent.trim().replace(/\s+/g, ' ').slice(0, 120) }));
      const vacio = [...sec.querySelectorAll('p')].map((x) => ({ t: x.textContent, color: getComputedStyle(x).color, fs: getComputedStyle(x).fontSize }));
      return { seccion: true, oculta: sec.hidden, alto: Math.round(r.height), ancho: Math.round(r.width), hijos, parrafos: vacio,
        tieneLista: !!sec.querySelector('.job-doc-list'), paginaDesborda: se.scrollWidth > innerWidth,
        pestanas: [...document.querySelectorAll('.detail-pestanas [role="tab"]')].map((b) => b.textContent.trim()) };
    });
    m.pulsada = pulsada; m.errores = errores;
    medida.pasadas[p.clave] = m;
    await page.evaluate(() => { const s = document.querySelector('.detail-pestanas'); if (s) s.scrollIntoView({ block: 'start', behavior: 'instant' }); window.scrollBy({ top: -12, behavior: 'instant' }); });
    await page.waitForTimeout(300);
    await page.screenshot({ path: path.join(OUT, `${p.clave}-facturas.png`) });
    await ctx.close();
  }
} finally { await browser.close(); }
medida.abortadas = abortadas; medida.cualesAbortadas = [...cuales]; medida.servidasDelArbol = servidas;
fs.writeFileSync(path.join(OUT, `medida-${medida.modo}.json`), JSON.stringify(medida, null, 2));
console.log(JSON.stringify(medida, null, 2));
