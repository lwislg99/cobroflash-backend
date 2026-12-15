// SCRUM-2010 B2 · BANCO de navegador de «Volver a en curso» en el «⋯» de la ficha. El MISMO para «antes» y «después».
//
// Abre yaqu.app con la cuenta QA (merchant 46; NUNCA la 47) en la ficha de un trabajo TERMINADO y mide el «⋯».
// La cookie sale de `C:/Users/Admin/.yaqu-qa-sesion.txt` y no se imprime. serviceWorkers:'block'.
//
// 🔴 EN PRODUCCIÓN NO SE CAMBIA NINGÚN ESTADO. Todo lo que no es GET se ABORTA y se cuenta, salvo
// `PATCH /admin/jobs/:id`, que se CONTESTA AQUÍ, en el navegador, con una respuesta del contrato de B2
// (docs/master/SCRUM-2010.md): la petición no sale de la máquina. Se guarda el CUERPO que la ficha quiso mandar.
//
// `--arbol <carpeta>` sirve `jobDetailView.js` y `jobActionsRegistry.js` de esa carpeta (el «después»).
// Uso: node banco-volver-a-en-curso.mjs <salida> <jobId> [--arbol <carpeta-con-public>]
// Escenarios del «después»: 200 (la ficha se relee) y 409 (`invalid_transition` → caja de error de la ficha).
import { createRequire } from 'node:module';
import fs from 'node:fs';
import path from 'node:path';

const require = createRequire('C:/Users/Admin/AppData/Local/npm-cache/_npx/e41f203b7505f1fb/node_modules/');
const { chromium } = require('playwright-core');

const OUT = process.argv[2];
const JOB = Number(process.argv[3]);
const iArbol = process.argv.indexOf('--arbol');
const ARBOL = iArbol > 0 ? process.argv[iArbol + 1] : null;
if (!OUT || !Number.isInteger(JOB)) { console.error('uso: node banco-volver-a-en-curso.mjs <salida> <jobId> [--arbol <carpeta>]'); process.exit(3); }
const JS = 'application/javascript; charset=utf-8';
const PIEZAS = ARBOL ? Object.fromEntries(['jobDetailView.js', 'jobActionsRegistry.js']
  .map((f) => [`/dashboard/js/${f}`, [path.join(ARBOL, 'public/dashboard/js', f), JS]])) : {};
for (const [, [f]] of Object.entries(PIEZAS)) if (!fs.existsSync(f)) { console.error('falta ' + f); process.exit(3); }
fs.mkdirSync(OUT, { recursive: true });
const cookie = fs.readFileSync('C:/Users/Admin/.yaqu-qa-sesion.txt', 'utf8').trim().replace(/^pf_session=/, '').split(';')[0];
const T = 'Volver a en curso';
const PASADAS = [
  { clave: '390', w: 390, h: 844, movil: true },
  { clave: '1280', w: 1280, h: 800, movil: false },
];

const medida = { modo: ARBOL ? 'despues' : 'antes', job: JOB, arbol: ARBOL, cuando: new Date().toISOString(), pasadas: {} };
const browser = await chromium.launch();
let abortadas = 0;
let servidas = 0;
const simuladas = [];
try {
  for (const p of PASADAS) {
    const escenarios = ARBOL ? ['200', '409'] : ['antes'];
    medida.pasadas[p.clave] = {};
    for (const esc of escenarios) {
      const ctx = await browser.newContext({
        viewport: { width: p.w, height: p.h }, deviceScaleFactor: p.movil ? 2 : 1, isMobile: p.movil, hasTouch: p.movil,
        serviceWorkers: 'block', locale: 'es-ES', timezoneId: 'Europe/Madrid',
      });
      await ctx.addCookies([{ name: 'pf_session', value: cookie, domain: 'yaqu.app', path: '/', secure: true, httpOnly: true }]);
      const page = await ctx.newPage();
      let lecturas = 0;
      await page.route('**/*', async (route) => {
        const req = route.request();
        const u = new URL(req.url());
        if (u.hostname === 'yaqu.app' && /^\/admin\/jobs\/\d+$/.test(u.pathname)) {
          if (req.method() === 'PATCH') {
            simuladas.push({ pasada: p.clave, esc, ruta: u.pathname, cuerpo: JSON.parse(req.postData() || 'null') });
            if (esc === '409') return route.fulfill({ status: 409, contentType: 'application/json', body: JSON.stringify({ error: 'invalid_transition', from: 'cerrado', to: 'en_curso' }) });
            return route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ id: JOB, status: 'en_curso' }) });
          }
          if (req.method() === 'GET') lecturas++;
        }
        if (req.method() !== 'GET') { abortadas++; return route.abort(); }
        const pieza = u.hostname === 'yaqu.app' ? PIEZAS[u.pathname] : null;
        if (pieza) { servidas++; return route.fulfill({ status: 200, contentType: pieza[1], body: fs.readFileSync(pieza[0]) }); }
        return route.continue();
      });
      const errores = [];
      page.on('pageerror', (e) => errores.push('pageerror: ' + String(e.message || e)));
      page.on('console', (c) => { if (c.type() === 'error') errores.push('console: ' + c.text().slice(0, 200)); });
      const r = { errores };
      medida.pasadas[p.clave][esc] = r;
      const pre = `${p.clave}-${esc}`;

      await page.goto(`https://yaqu.app/dashboard/#jobs-detail/${JOB}`, { waitUntil: 'networkidle' });
      await page.waitForSelector('.detail-head-acciones', { timeout: 20000 });
      await page.waitForTimeout(1000);
      r.estado = await page.evaluate(() => (document.querySelector('.detail-head .status-pill, .status-pill')?.textContent || '').trim());
      await page.evaluate(() => document.querySelector('.detail-head-acciones .overflow-trigger')?.click());
      await page.waitForTimeout(400);
      r.menu = await page.evaluate(() => [...document.querySelectorAll('[role="menu"] button, .overflow-panel button, .overflow-menu button')]
        .filter((b) => b.offsetParent || b.getClientRects().length)
        .map((b) => { const q = b.getBoundingClientRect(); return { t: (b.textContent || '').trim(), w: Math.round(q.width), h: Math.round(q.height) }; }));
      r.desborda = await page.evaluate(() => document.scrollingElement.scrollWidth > innerWidth);
      await page.screenshot({ path: path.join(OUT, `${pre}-1-menu.png`) });
      r.ofrece = r.menu.some((b) => b.t === T);
      if (!ARBOL) { await ctx.close(); continue; }

      const antes = lecturas;
      r.pulso = await page.evaluate((t) => {
        const b = [...document.querySelectorAll('button')].find((x) => (x.textContent || '').trim() === t && (x.offsetParent || x.getClientRects().length));
        if (!b) return false; b.click(); return true;
      }, T);
      await page.waitForTimeout(1800);
      r.simulada = simuladas.filter((s) => s.pasada === p.clave && s.esc === esc).at(-1) || null;
      r.releyo = lecturas > antes;
      r.cajaError = await page.evaluate(() => [...document.querySelectorAll('.alert')].filter((a) => a.offsetParent && a.textContent.trim())
        .map((a) => a.textContent.trim()).find((t) => /^No se pudo completar la acción/.test(t)) || null);
      await page.screenshot({ path: path.join(OUT, `${pre}-2-tras-pulsar.png`) });
      await ctx.close();
    }
  }
} finally {
  await browser.close();
}
medida.abortadas = abortadas;
medida.servidas = servidas;
medida.simuladas = simuladas;
fs.writeFileSync(path.join(OUT, `medida-${medida.modo}.json`), JSON.stringify(medida, null, 2));
console.log(JSON.stringify({ modo: medida.modo, abortadas, servidas, simuladas: simuladas.length }));
