// SCRUM-2009 · BANCO de la lista de Trabajos: el MISMO para el «antes» y el «después».
//
// Abre yaqu.app con la cuenta QA (merchant 46; NUNCA la 47) y SÓLO GET: cualquier otro método se
// ABORTA y se cuenta. serviceWorkers:'block'. La cookie sale de `C:/Users/Admin/.yaqu-qa-sesion.txt`
// (la deja `scripts/qa/sesion-panel.mjs login`) y no se imprime.
//
// Lo que cambia entre «antes» y «después» es SOLO de dónde salen las dos piezas que toca el ticket:
// `--arbol <carpeta>` sirve `public/dashboard/js/jobsView.js` y `public/dashboard/css/styles.css` de
// esa carpeta en lugar de los de producción. Así los dos lados miden los MISMOS datos, la misma hora
// y el mismo resto de la aplicación; la diferencia es el código del ticket y nada más.
//
// Uso: node banco-lista.mjs <carpeta-salida> --arbol <carpeta-con-public>
//
// Mide, a 390 y a 1280: la pestaña por defecto (cuántas filas, cuántas ENTERAS sin bajar, alto de
// cada fila, píldoras, la cifra «Para hoy»), cada pestaña, y si la pieza servida es la del árbol
// (control positivo: el testigo `--jobs-lavado` de la hoja y la presencia de `renderJobsView`).
import { createRequire } from 'node:module';
import fs from 'node:fs';
import path from 'node:path';

const require = createRequire('C:/Users/Admin/AppData/Local/npm-cache/_npx/e41f203b7505f1fb/node_modules/');
const { chromium } = require('playwright-core');

const OUT = process.argv[2];
const iArbol = process.argv.indexOf('--arbol');
const ARBOL = iArbol > 0 ? process.argv[iArbol + 1] : null;
if (!OUT || !ARBOL) { console.error('uso: node banco-lista.mjs <carpeta-salida> --arbol <carpeta-con-public>'); process.exit(3); }
const PIEZAS = {
  '/dashboard/js/jobsView.js': [path.join(ARBOL, 'public/dashboard/js/jobsView.js'), 'application/javascript; charset=utf-8'],
  '/dashboard/css/styles.css': [path.join(ARBOL, 'public/dashboard/css/styles.css'), 'text/css; charset=utf-8'],
};
for (const [, [f]] of Object.entries(PIEZAS)) if (!fs.existsSync(f)) { console.error('falta ' + f); process.exit(3); }
fs.mkdirSync(OUT, { recursive: true });
const cookie = fs.readFileSync('C:/Users/Admin/.yaqu-qa-sesion.txt', 'utf8').trim().replace(/^pf_session=/, '').split(';')[0];
const ANCHOS = [[390, 844, true], [1280, 800, false]];

function medirLista() {
  const filas = [...document.querySelectorAll('tr.jobs-fila')];
  const vh = innerHeight;
  const out = {
    vw: innerWidth, vh, altoPagina: document.scrollingElement.scrollHeight,
    desbordeHorizontal: document.scrollingElement.scrollWidth > innerWidth,
    pestanas: [...document.querySelectorAll('.data-card-tab')].map((b) => ({ tab: b.dataset.tab, t: b.textContent.trim().replace(/\s+/g, ' '), activa: b.classList.contains('active') })),
    cifras: (document.querySelector('.jobs-cifras')?.innerText || '').replace(/\s+/g, ' ').trim(),
    // Lo que hay ENCIMA de la primera fila, pieza a pieza: y y alto de cada bloque.
    encima: Object.fromEntries([['cifras', '.jobs-cifras'], ['cabecera', '.jobs-cabecera'], ['pestanas', '.data-card-tabs'], ['barra', '.jobs-barra'], ['filtros', '.jobs-filtros']]
      .map(([k, sel]) => { const e = document.querySelector(sel); const r = e && e.getBoundingClientRect(); return [k, r ? { y: Math.round(r.top + scrollY), alto: Math.round(r.height) } : null]; })),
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
      pildoras: [...tr.querySelectorAll('.status-pill')].map((p) => p.textContent.trim()),
      texto: tr.innerText.replace(/\s+/g, ' ').trim().slice(0, 140),
      botones: [...tr.querySelectorAll('button')].filter((b) => b.offsetParent).map((b) => {
        const r = b.getBoundingClientRect();
        return `${b.textContent.trim() || b.getAttribute('aria-label') || '?'}[${Math.round(r.width)}x${Math.round(r.height)}]`;
      }),
    });
  }
  return out;
}

const medida = { url: 'https://yaqu.app/dashboard/#jobs', arbol: ARBOL, cuando: new Date().toISOString(), anchos: {} };
const browser = await chromium.launch();
let abortadas = 0;
let servidas = 0;
try {
  for (const [w, h, movil] of ANCHOS) {
    const ctx = await browser.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: movil ? 2 : 1, isMobile: movil, hasTouch: movil, serviceWorkers: 'block', locale: 'es-ES', timezoneId: 'Europe/Madrid' });
    await ctx.addCookies([{ name: 'pf_session', value: cookie, domain: 'yaqu.app', path: '/', secure: true, httpOnly: true }]);
    const page = await ctx.newPage();
    await page.route('**/*', (route) => {
      const req = route.request();
      if (req.method() !== 'GET') { abortadas++; return route.abort(); }
      const u = new URL(req.url());
      const pieza = u.hostname === 'yaqu.app' ? PIEZAS[u.pathname] : null;
      if (pieza) { servidas++; return route.fulfill({ status: 200, contentType: pieza[1], body: fs.readFileSync(pieza[0]) }); }
      return route.continue();
    });
    const errores = [];
    page.on('pageerror', (e) => errores.push(String(e.message || e)));
    const m = { errores, pestanas: {} };
    medida.anchos[w] = m;

    await page.goto('https://yaqu.app/dashboard/#jobs', { waitUntil: 'networkidle' });
    await page.waitForSelector('tr.jobs-fila, .jobs-vacio-filtro', { timeout: 20000 });
    await page.waitForTimeout(800);
    m.control = await page.evaluate(() => ({
      testigoHoja: getComputedStyle(document.querySelector('.jobs-pantalla')).getPropertyValue('--jobs-lavado').trim(),
      vista: typeof window.renderJobsView === 'function' || typeof renderJobsView === 'function',
      usuario: (document.querySelector('[data-user-email], .user-email')?.textContent || '').includes('+qa') ? '+qa' : 'no-leido',
    }));
    m.porDefecto = await page.evaluate(medirLista);
    await page.screenshot({ path: path.join(OUT, `${w}-lista-por-defecto.png`) });
    await page.screenshot({ path: path.join(OUT, `${w}-lista-por-defecto-entera.png`), fullPage: true });

    const tabs = await page.$$eval('.data-card-tab', (bs) => bs.map((b) => b.dataset.tab));
    for (const tab of tabs) {
      await page.click(`.data-card-tab[data-tab="${tab}"]`);
      await page.waitForTimeout(400);
      await page.evaluate(() => scrollTo(0, 0));
      m.pestanas[tab] = await page.evaluate(medirLista);
      await page.screenshot({ path: path.join(OUT, `${w}-pestana-${tab}.png`) });
    }
    await ctx.close();
  }
} finally {
  await browser.close();
}
medida.abortadas = abortadas;
medida.piezasServidasDelArbol = servidas;
fs.writeFileSync(path.join(OUT, 'medida.json'), JSON.stringify(medida, null, 2));
const r = (w) => medida.anchos[w].porDefecto;
console.log(`hecho · no-GET abortadas: ${abortadas} · piezas servidas del árbol: ${servidas}`);
for (const w of [390, 1280]) {
  const d = r(w);
  console.log(`${w}: filas ${d.filas.length} · enteras sin bajar ${d.filasSinScroll} · alto fila ${Math.min(...d.filas.map((f) => f.alto))}-${Math.max(...d.filas.map((f) => f.alto))} · página ${d.altoPagina} · desborde-h ${d.desbordeHorizontal} · errores ${medida.anchos[w].errores.length} · pestaña activa ${d.pestanas.find((p) => p.activa)?.t} · cifras «${d.cifras.slice(0, 80)}»`);
}
