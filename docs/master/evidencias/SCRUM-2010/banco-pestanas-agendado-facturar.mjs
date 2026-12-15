// SCRUM-2010e (S2) · BANCO de navegador de tres restos de la pantalla de Trabajos. El MISMO para «antes» y «después».
//
//   ① la tira de pestañas de estado de la LISTA (#jobs): ¿cabe cada pestaña entera, sin desbordar la página, a 44 px?
//   ② la ficha de un trabajo AGENDADO: ¿qué acciones ofrece la cabecera y su «⋯»?
//   ③ la ficha de un trabajo con «… aceptados y sin facturar»: ¿adónde lleva «Facturar el trabajo»? (SCRUM-2014 c.23394)
//
// Abre yaqu.app con la cuenta QA (merchant 46; NUNCA la 47). La cookie sale de `C:/Users/Admin/.yaqu-qa-sesion.txt` y
// no se imprime. serviceWorkers:'block'. 🔴 EN PRODUCCIÓN NO SE ESCRIBE NADA: todo lo que no es GET se ABORTA y se
// cuenta (el resultado lo lleva `abortadas`). No se pulsa nada que escriba: en ③ se pulsa un botón que NAVEGA.
//
// `--arbol <carpeta>` sirve `public/dashboard/{js,css}/*` de esa carpeta (el «después»); sin él, lo que sirve
// producción (el «antes»). Chrome SIN `--force-color-profile=srgb` (nunca-mas.md §5).
//
// Uso: node banco-pestanas-agendado-facturar.mjs <salida> <jobAgendado> <jobSinFacturar> [--arbol <carpeta>]
import { createRequire } from 'node:module';
import fs from 'node:fs';
import path from 'node:path';

const require = createRequire('C:/Users/Admin/AppData/Local/npm-cache/_npx/e41f203b7505f1fb/node_modules/');
const { chromium } = require('playwright-core');

const OUT = process.argv[2];
const AGENDADO = Number(process.argv[3]);
const SIN_FACTURAR = Number(process.argv[4]);
const iArbol = process.argv.indexOf('--arbol');
const ARBOL = iArbol > 0 ? process.argv[iArbol + 1] : null;
if (!OUT || !Number.isInteger(AGENDADO) || !Number.isInteger(SIN_FACTURAR)) {
  console.error('uso: node banco-pestanas-agendado-facturar.mjs <salida> <jobAgendado> <jobSinFacturar> [--arbol <carpeta>]');
  process.exit(3);
}
if (ARBOL && !fs.existsSync(path.join(ARBOL, 'public/dashboard/js/jobsView.js'))) { console.error('el árbol no tiene public/dashboard'); process.exit(3); }
fs.mkdirSync(OUT, { recursive: true });
const cookie = fs.readFileSync('C:/Users/Admin/.yaqu-qa-sesion.txt', 'utf8').trim().replace(/^pf_session=/, '').split(';')[0];
const TIPOS = { '.js': 'application/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8' };

const PASADAS = [
  { clave: '390', w: 390, h: 844, movil: true },
  { clave: '1280', w: 1280, h: 800, movil: false },
];

const medida = { modo: ARBOL ? 'despues' : 'antes', arbol: ARBOL, cuando: new Date().toISOString(), pasadas: {} };
let abortadas = 0;
const cualesAbortadas = new Set();
let servidas = 0;
const browser = await chromium.launch({ ignoreDefaultArgs: ['--force-color-profile=srgb'] });
try {
  for (const p of PASADAS) {
    const ctx = await browser.newContext({
      viewport: { width: p.w, height: p.h }, deviceScaleFactor: p.movil ? 2 : 1, isMobile: p.movil, hasTouch: p.movil,
      serviceWorkers: 'block', locale: 'es-ES', timezoneId: 'Europe/Madrid',
    });
    await ctx.addCookies([{ name: 'pf_session', value: cookie, domain: 'yaqu.app', path: '/', secure: true, httpOnly: true }]);
    const page = await ctx.newPage();
    await page.route('**/*', async (route) => {
      const req = route.request();
      if (req.method() !== 'GET') { abortadas++; cualesAbortadas.add(`${req.method()} ${new URL(req.url()).pathname}`); return route.abort(); }
      const u = new URL(req.url());
      if (ARBOL && u.hostname === 'yaqu.app' && /^\/dashboard\/(js|css)\/[\w.-]+\.(js|css)$/.test(u.pathname)) {
        const f = path.join(ARBOL, 'public', u.pathname);
        if (fs.existsSync(f)) { servidas++; return route.fulfill({ status: 200, contentType: TIPOS[path.extname(f)], body: fs.readFileSync(f) }); }
      }
      return route.continue();
    });
    const errores = [];
    page.on('pageerror', (e) => errores.push('pageerror: ' + String(e.message || e)));
    const m = { errores };
    medida.pasadas[p.clave] = m;

    // ── ① LA TIRA DE PESTAÑAS DE LA LISTA ────────────────────────────────────────────────────────
    await page.goto('https://yaqu.app/dashboard/#jobs', { waitUntil: 'networkidle' });
    await page.waitForSelector('.jobs-pantalla .data-card-tabs .data-card-tab', { timeout: 20000 });
    await page.waitForTimeout(600);
    m.tira = await page.evaluate(() => {
      const t = document.querySelector('.jobs-pantalla .data-card-tabs');
      const r = t.getBoundingClientRect();
      const se = document.scrollingElement;
      const pestanas = [...t.querySelectorAll('.data-card-tab')].map((b) => {
        const q = b.getBoundingClientRect();
        return { t: b.textContent.trim().replace(/\s+/g, ' '), x: Math.round(q.left), y: Math.round(q.top), w: Math.round(q.width), h: Math.round(q.height),
          entera: q.left >= r.left - 0.5 && q.right <= r.right + 0.5 && q.top >= r.top - 0.5 && q.bottom <= r.bottom + 0.5 && q.right <= innerWidth + 0.5 };
      });
      return { vw: innerWidth, ancho: Math.round(r.width), alto: Math.round(r.height), scrollWidth: t.scrollWidth, clientWidth: t.clientWidth,
        desplaza: t.scrollWidth > t.clientWidth + 0.5, paginaDesborda: se.scrollWidth > innerWidth, pestanas,
        todasEnteras: pestanas.every((x) => x.entera), todas44: pestanas.every((x) => x.h >= 44) };
    });
    await page.evaluate(() => document.querySelector('.jobs-pantalla .data-card-tabs').scrollIntoView({ block: 'start' }));
    await page.evaluate(() => window.scrollBy(0, -12));
    await page.screenshot({ path: path.join(OUT, `${p.clave}-1-lista-pestanas.png`) });
    // Pulsar cada pestaña (no escribe: filtra en el cliente) y comprobar que la activa se ve entera.
    m.alPulsar = [];
    const n = m.tira.pestanas.length;
    for (let i = 0; i < n; i++) {
      m.alPulsar.push(await page.evaluate((k) => {
        const t = document.querySelector('.jobs-pantalla .data-card-tabs');
        const b = t.querySelectorAll('.data-card-tab')[k];
        b.click();
        const r = t.getBoundingClientRect();
        const q = b.getBoundingClientRect();
        return { t: b.textContent.trim().replace(/\s+/g, ' '), activa: b.classList.contains('active'),
          entera: q.left >= r.left - 0.5 && q.right <= r.right + 0.5 && q.right <= innerWidth + 0.5 };
      }, i));
    }
    m.paginaDesbordaTrasPulsar = await page.evaluate(() => document.scrollingElement.scrollWidth > innerWidth);

    // ── ② LA FICHA DE UN TRABAJO AGENDADO ─────────────────────────────────────────────────────────
    const leerCabecera = () => page.evaluate(() => {
      const h = document.querySelector('.detail-head-acciones');
      if (!h) return null;
      const botones = [...h.querySelectorAll('button')].filter((b) => (b.offsetParent || b.getClientRects().length) && !b.closest('[role="menu"], .overflow-panel, .overflow-menu'))
        .map((b) => { const q = b.getBoundingClientRect(); return { t: b.textContent.trim(), cls: b.className, w: Math.round(q.width), h: Math.round(q.height) }; });
      return { estado: (document.querySelector('.detail-head .status-pill')?.textContent || '').trim(), botones };
    });
    const leerMenu = async () => {
      const hay = await page.evaluate(() => { const t = document.querySelector('.detail-head-acciones .overflow-trigger'); if (!t) return false; t.click(); return true; });
      if (!hay) return null;
      await page.waitForTimeout(400);
      const menu = await page.evaluate(() => [...document.querySelectorAll('[role="menu"] button, .overflow-panel button, .overflow-menu button')]
        .filter((b) => b.offsetParent || b.getClientRects().length)
        .map((b) => { const q = b.getBoundingClientRect(); return { t: (b.textContent || '').trim(), w: Math.round(q.width), h: Math.round(q.height) }; }));
      return menu;
    };
    // Cada paso arranca de una carga LIMPIA: un `goto` que solo cambia el `#hash` no recarga, y el «⋯» o el modal
    // del paso anterior se quedaban abiertos encima de la foto siguiente (medido: la primera pasada lo hizo).
    await page.goto('about:blank');
    await page.goto(`https://yaqu.app/dashboard/#jobs-detail/${AGENDADO}`, { waitUntil: 'networkidle' });
    await page.waitForSelector('.detail-head-acciones', { timeout: 20000 });
    await page.waitForTimeout(1000);
    m.agendado = { job: AGENDADO, cabecera: await leerCabecera() };
    await page.screenshot({ path: path.join(OUT, `${p.clave}-2-agendado-ficha.png`) });
    m.agendado.menu = await leerMenu();
    m.agendado.paginaDesborda = await page.evaluate(() => document.scrollingElement.scrollWidth > innerWidth);
    await page.screenshot({ path: path.join(OUT, `${p.clave}-3-agendado-menu.png`) });
    // Abrir «Reagendar» si está (abre una modal; NO se confirma: cancelar no escribe).
    m.agendado.reagendar = await page.evaluate(() => {
      const b = [...document.querySelectorAll('[role="menu"] button, .overflow-panel button, .overflow-menu button, .detail-head-acciones button')]
        .find((x) => (x.textContent || '').trim() === 'Reagendar' && (x.offsetParent || x.getClientRects().length));
      if (!b) return null; b.click(); return true;
    });
    if (m.agendado.reagendar) {
      await page.waitForTimeout(500);
      m.agendado.modal = await page.evaluate(() => {
        const d = [...document.querySelectorAll('.modal, [role="dialog"]')].find((x) => x.offsetParent || x.getClientRects().length);
        return d ? { titulo: (d.querySelector('h2, h3, .modal-title')?.textContent || '').trim(), fecha: d.querySelector('input[type="date"], input[type="datetime-local"]')?.value || null } : null;
      });
      await page.screenshot({ path: path.join(OUT, `${p.clave}-4-agendado-reagendar-modal.png`) });
    }

    // ── ③ «FACTURAR EL TRABAJO» DE «LO QUE FALTA» ─────────────────────────────────────────────────
    await page.goto('about:blank');
    await page.goto(`https://yaqu.app/dashboard/#jobs-detail/${SIN_FACTURAR}`, { waitUntil: 'networkidle' });
    await page.waitForSelector('.detail-head-acciones', { timeout: 20000 });
    await page.waitForTimeout(1000);
    const f = { job: SIN_FACTURAR };
    m.facturar = f;
    f.hueco = await page.evaluate(() => {
      const h = document.querySelector('[data-hueco="sin-facturar-nada"]');
      return h ? h.textContent.trim().replace(/\s+/g, ' ') : null;
    });
    f.pulso = await page.evaluate(() => {
      const b = document.querySelector('[data-hueco="sin-facturar-nada"] button');
      if (!b) return false; b.click(); return true;
    });
    await page.waitForTimeout(1500);
    f.despues = await page.evaluate(() => {
      const abierta = [...document.querySelectorAll('[data-seccion]')].filter((s) => s.offsetParent || s.getClientRects().length).map((s) => s.dataset.seccion);
      const textos = [...document.querySelectorAll('button, a')].filter((b) => b.offsetParent || b.getClientRects().length)
        .map((b) => (b.textContent || '').trim());
      const h = [...document.querySelectorAll('h2, h3')].filter((x) => x.offsetParent).map((x) => x.textContent.trim());
      return { seccionesVisibles: abierta, panelFactura: textos.includes('Abrir factura'), titulos: h.slice(0, 8),
        hash: location.hash, paginaDesborda: document.scrollingElement.scrollWidth > innerWidth };
    });
    await page.screenshot({ path: path.join(OUT, `${p.clave}-5-tras-facturar-el-trabajo.png`) });
    await ctx.close();
  }
} finally {
  await browser.close();
}
medida.abortadas = abortadas;
medida.cualesAbortadas = [...cualesAbortadas];
medida.servidas = servidas;
fs.writeFileSync(path.join(OUT, `medida-${medida.modo}.json`), JSON.stringify(medida, null, 2));
console.log(JSON.stringify({ modo: medida.modo, abortadas, cualesAbortadas: medida.cualesAbortadas, servidas }));
