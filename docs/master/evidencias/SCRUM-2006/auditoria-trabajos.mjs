// SCRUM-2006 (2009 + 2010) · AUDITORÍA de la pantalla de Trabajos y de sus estados en yaqu.app.
// Cuenta QA (merchant 46; NUNCA la 47). SÓLO GET: cualquier otro método se ABORTA y se cuenta.
// serviceWorkers:'block'. La cookie sale del fichero de `scripts/qa/sesion-panel.mjs login` y no se imprime.
//
// Uso: node auditoria-trabajos.mjs <carpeta-salida>
//
// Mide, a 390 y a 1280:
//   ① la lista con la pestaña por defecto: filas, estado de cada fila, cuántas se ven SIN scroll,
//      altura de la página y pestañas con su contador;
//   ② cada pestaña de estado (foto del primer pantallazo + filas);
//   ③ la ficha de un trabajo de cada estado (píldora, botones visibles, foto del primer pantallazo).
// Escribe `medida.json` y los PNG en la carpeta de salida.
import { createRequire } from 'node:module';
import fs from 'node:fs';
import path from 'node:path';

const require = createRequire('C:/Users/Admin/AppData/Local/npm-cache/_npx/e41f203b7505f1fb/node_modules/');
const { chromium } = require('playwright-core');

const OUT = process.argv[2];
if (!OUT) { console.error('uso: node auditoria-trabajos.mjs <carpeta-salida>'); process.exit(3); }
fs.mkdirSync(OUT, { recursive: true });
const cookie = fs.readFileSync('C:/Users/Admin/.yaqu-qa-sesion.txt', 'utf8').trim().replace(/^pf_session=/, '').split(';')[0];
const ANCHOS = [[390, 844, true], [1280, 800, false]];
// Un trabajo de cada estado en la cuenta QA (censo de GET /admin/jobs del 10-dic-2026).
const FICHAS = { pendiente_agendar: 81, agendado: 86, en_curso: 77, terminado: 96, cerrado: 79 };

function medirLista() {
  const filas = [...document.querySelectorAll('tr.jobs-fila')];
  const vh = innerHeight;
  const out = {
    vw: innerWidth, vh, altoPagina: document.scrollingElement.scrollHeight,
    pestanas: [...document.querySelectorAll('.data-card-tab')].map((b) => ({ t: b.textContent.trim().replace(/\s+/g, ' '), activa: b.classList.contains('active') })),
    cifras: (document.querySelector('.jobs-cifras')?.innerText || '').replace(/\s+/g, ' ').trim(),
    primeraFilaY: null, filas: [], filasSinScroll: 0,
    verCerrados: (document.querySelector('tr.jobs-grupo-abrir')?.innerText || '').trim() || null,
    vacio: (document.querySelector('.jobs-vacio-filtro')?.innerText || '').trim() || null,
  };
  for (const tr of filas) {
    const q = tr.getBoundingClientRect();
    const y = Math.round(q.top + scrollY);
    if (out.primeraFilaY === null) out.primeraFilaY = y;
    if (q.bottom <= vh) out.filasSinScroll++;
    out.filas.push({
      y, alto: Math.round(q.height),
      pildora: (tr.querySelector('.status-pill, .badge')?.textContent || '').trim(),
      texto: tr.innerText.replace(/\s+/g, ' ').trim().slice(0, 160),
      botones: [...tr.querySelectorAll('button')].filter((b) => b.offsetParent).map((b) => b.textContent.trim()).filter(Boolean),
    });
  }
  return out;
}

function medirFicha() {
  const vis = (e) => !!e.offsetParent;
  return {
    pildora: (document.querySelector('.detail-page .status-pill')?.textContent || '').trim(),
    titulo: (document.querySelector('.detail-page h1, .detail-page h2')?.textContent || '').trim(),
    cabecera: [...document.querySelectorAll('.detail-head button')].filter(vis).map((b) => `${b.textContent.trim()}${b.dataset.accion === 'cta' ? ' [CTA]' : ''}`),
    botones: [...document.querySelectorAll('.detail-page button')].filter(vis).map((b) => b.textContent.trim()).filter(Boolean).slice(0, 40),
    secciones: [...document.querySelectorAll('.detail-page h2, .detail-page h3')].filter(vis).map((h) => h.textContent.trim()).slice(0, 30),
    altoPagina: document.scrollingElement.scrollHeight,
  };
}

const medida = { url: 'https://yaqu.app/dashboard/#jobs', cuando: new Date().toISOString(), anchos: {} };
const browser = await chromium.launch();
let abortadas = 0;
try {
  for (const [w, h, movil] of ANCHOS) {
    const ctx = await browser.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: movil ? 2 : 1, isMobile: movil, hasTouch: movil, serviceWorkers: 'block', locale: 'es-ES', timezoneId: 'Europe/Madrid' });
    await ctx.addCookies([{ name: 'pf_session', value: cookie, domain: 'yaqu.app', path: '/', secure: true, httpOnly: true }]);
    const page = await ctx.newPage();
    await page.route('**/*', (route) => {
      if (route.request().method() !== 'GET') { abortadas++; return route.abort(); }
      return route.continue();
    });
    const errores = [];
    page.on('pageerror', (e) => errores.push(String(e.message || e)));
    const m = { errores, pestanas: {}, fichas: {} };
    medida.anchos[w] = m;

    await page.goto('https://yaqu.app/dashboard/#jobs', { waitUntil: 'networkidle' });
    await page.waitForSelector('tr.jobs-fila', { timeout: 20000 });
    await page.waitForTimeout(800);
    m.porDefecto = await page.evaluate(medirLista);
    await page.screenshot({ path: path.join(OUT, `${w}-lista-por-defecto.png`) });
    await page.screenshot({ path: path.join(OUT, `${w}-lista-por-defecto-entera.png`), fullPage: true });

    const tabs = await page.$$eval('.data-card-tab', (bs) => bs.map((b) => b.dataset.tab));
    for (const tab of tabs) {
      if (tab === 'all') continue;
      await page.click(`.data-card-tab[data-tab="${tab}"]`);
      await page.waitForTimeout(400);
      await page.evaluate(() => scrollTo(0, 0));
      m.pestanas[tab] = await page.evaluate(medirLista);
      await page.screenshot({ path: path.join(OUT, `${w}-pestana-${tab}.png`) });
    }

    for (const [estado, id] of Object.entries(FICHAS)) {
      await page.goto('https://yaqu.app/dashboard/#jobs', { waitUntil: 'networkidle' });
      await page.waitForSelector('tr.jobs-fila', { timeout: 20000 });
      // La pestaña del estado, para que el cerrado esté a la vista; luego «Ver detalle» de SU fila.
      await page.click(`.data-card-tab[data-tab="${estado}"]`);
      await page.waitForTimeout(300);
      const abierto = await page.evaluate((jid) => {
        for (const tr of document.querySelectorAll('tr.jobs-fila')) {
          const b = [...tr.querySelectorAll('button')].find((x) => x.textContent.trim() === 'Ver detalle');
          if (b && (tr.dataset.id == jid || tr.dataset.jobId == jid || tr.innerHTML.includes(`#${jid}`))) { b.click(); return 'por-id'; }
        }
        const tr = document.querySelector('tr.jobs-fila');
        const b = tr && [...tr.querySelectorAll('button')].find((x) => x.textContent.trim() === 'Ver detalle');
        if (b) { b.click(); return 'primera-de-la-pestana'; }
        return null;
      }, id);
      if (!abierto) { m.fichas[estado] = { error: 'no encontré la fila' }; continue; }
      await page.waitForSelector('.detail-page', { timeout: 20000 });
      await page.waitForTimeout(900);
      m.fichas[estado] = { como: abierto, ...(await page.evaluate(medirFicha)) };
      await page.screenshot({ path: path.join(OUT, `${w}-ficha-${estado}.png`) });
    }
    await ctx.close();
  }
} finally {
  await browser.close();
}
medida.abortadas = abortadas;
fs.writeFileSync(path.join(OUT, 'medida.json'), JSON.stringify(medida, null, 2));
console.log(`hecho · peticiones no-GET abortadas: ${abortadas} · ${path.join(OUT, 'medida.json')}`);
