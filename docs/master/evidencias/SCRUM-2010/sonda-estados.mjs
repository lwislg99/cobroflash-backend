// SCRUM-2010 · sonda de SOLO LECTURA de los estados del trabajo (cuenta QA, merchant 46). SOLO GET: lo demás se ABORTA y se cuenta.
// Uso: node sonda-estados.mjs <carpeta-salida>
import { createRequire } from 'node:module';
import fs from 'node:fs';
import path from 'node:path';

const require = createRequire('C:/Users/Admin/AppData/Local/npm-cache/_npx/e41f203b7505f1fb/node_modules/');
const { chromium } = require('playwright-core');

const OUT = process.argv[2];
if (!OUT) { console.error('uso: node sonda-estados.mjs <carpeta-salida>'); process.exit(3); }
fs.mkdirSync(OUT, { recursive: true });
const cookie = fs.readFileSync('C:/Users/Admin/.yaqu-qa-sesion.txt', 'utf8').trim().replace(/^pf_session=/, '').split(';')[0];
const ANCHOS = [[390, 844, true], [1280, 800, false]];
const FICHAS = { pendiente_agendar: 81, agendado: 86, en_curso: 77, terminado: 96, cerrado: 79 };
const norm = (s) => (s || '').replace(/\s+/g, ' ').trim();

function medirLista() {
  const vw = innerWidth;
  const tabs = [...document.querySelectorAll('.data-card-tab')].map((b) => {
    const r = b.getBoundingClientRect();
    return { clave: b.dataset.tab, t: b.textContent.trim().replace(/\s+/g, ' '), activa: b.classList.contains('active'),
      izq: Math.round(r.left), der: Math.round(r.right), fuera: r.right > vw + 0.5 || r.left < -0.5 };
  });
  const tira = document.querySelector('.data-card-tabs');
  const filas = [...document.querySelectorAll('tr.jobs-fila')].map((tr) => {
    const p = tr.querySelector('td.cell-status .status-pill');
    const cita = tr.querySelector('.jobs-cita-pasada');
    return {
      titulo: (tr.querySelector('.jobs-fila-trabajo, .jobs-fila-cliente')?.textContent || '').trim(),
      texto: tr.innerText.replace(/\s+/g, ' ').trim().slice(0, 200),
      pildora: p ? p.textContent.trim() : null, pildoraClase: p ? p.className : null,
      citaPasada: !!cita,
      botones: [...tr.querySelectorAll('button')].filter((b) => b.offsetParent).map((b) => b.textContent.trim() + (b.dataset.accion ? ` [${b.dataset.accion}]` : '')),
    };
  });
  return { vw, tiraScrollW: tira ? tira.scrollWidth : null, tiraClientW: tira ? tira.clientWidth : null,
    desbordaDoc: document.scrollingElement.scrollWidth > vw, tabs, nFilas: filas.length, filas,
    altoPagina: document.scrollingElement.scrollHeight };
}

function medirFicha() {
  const vis = (e) => !!e.offsetParent;
  const p = document.querySelector('.detail-page .status-pill');
  const cs = p ? getComputedStyle(p) : null;
  const vw = innerWidth;
  const fuera = [...document.querySelectorAll('.detail-head *')].filter((e) => { const r = e.getBoundingClientRect(); return r.width > 0 && (r.right > vw + 0.5 || r.left < -0.5); }).map((e) => e.tagName + '.' + e.className).slice(0, 8);
  const texto = document.querySelector('.detail-page')?.innerText.replace(/\s+/g, ' ') || '';
  const trozos = (re) => [...texto.matchAll(re)].map((m) => m[0]).slice(0, 6);
  return {
    pildora: p ? p.textContent.trim() : null, pildoraClase: p ? p.className : null,
    pildoraFondo: cs?.backgroundColor, pildoraColor: cs?.color,
    titulo: (document.querySelector('.detail-page h1, .detail-page h2')?.textContent || '').trim(),
    cabecera: [...document.querySelectorAll('.detail-head button')].filter(vis).map((b) => `${b.textContent.trim()}${b.dataset.accion ? ` [${b.dataset.accion}]` : ''}`),
    cta: [...document.querySelectorAll('.detail-page [data-accion="cta"]')].filter(vis).map((b) => b.textContent.trim()),
    botones: [...document.querySelectorAll('.detail-page button')].filter(vis).map((b) => b.textContent.trim()).filter(Boolean).slice(0, 40),
    secciones: [...document.querySelectorAll('.detail-page h2, .detail-page h3')].filter(vis).map((h) => h.textContent.trim()).slice(0, 30),
    cobro: trozos(/(Te falta por cobrar|Cobrado|Cobrar[^.·]{0,40}|Pendiente de cobro|Falta[^.·]{0,40}cobrar[^.·]{0,30}|Pagado[^.·]{0,30}|Sin cobrar[^.·]{0,30})/gi),
    cita: trozos(/(Cita pasada|Sin fecha|Agendad[oa][^.]{0,50}|\d{1,2} (?:de )?\w{3,10}\.?,? \d{1,2}:\d{2})/gi),
    triggers: [...document.querySelectorAll('.detail-page .overflow-trigger')].filter(vis).length,
    fueraDePantalla: fuera, desbordaDoc: document.scrollingElement.scrollWidth > vw,
    altoPagina: document.scrollingElement.scrollHeight,
  };
}

// abre el «⋯» (primer trigger visible dentro de `ambito`), lee los rótulos y devuelve {opciones}; foto opcional
async function abrirMenu(page, ambito, foto) {
  const t = await page.$(`${ambito} .overflow-trigger`);
  if (!t || !(await t.isVisible())) return { opciones: null, nota: 'sin «⋯» visible' };
  await t.click();
  await page.waitForTimeout(350);
  const opciones = await page.$$eval('.overflow-menu [role="menuitem"], .overflow-sheet [role="menuitem"]', (els) => els.map((e) => e.textContent.trim().replace(/\s+/g, ' ')));
  if (foto) await page.screenshot({ path: foto });
  await page.keyboard.press('Escape');
  await page.waitForTimeout(250);
  return { opciones };
}

const medida = { url: 'https://yaqu.app/dashboard/#jobs', cuandoUTC: new Date().toISOString(), anchos: {} };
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
    page.on('pageerror', (e) => errores.push('pageerror: ' + String(e.message || e)));
    page.on('console', (m) => { if (m.type() === 'error') errores.push('console: ' + m.text().slice(0, 200)); });
    const m = { errores, pestanas: {}, fichas: {} };
    medida.anchos[w] = m;

    await page.goto('https://yaqu.app/dashboard/#jobs', { waitUntil: 'networkidle' });
    if (/login|auth/i.test(page.url())) { console.error('SESION INVALIDA: ' + page.url()); process.exit(4); }
    await page.waitForSelector('tr.jobs-fila, .data-card-tab', { timeout: 20000 });
    await page.waitForTimeout(900);
    m.lista = await page.evaluate(medirLista);
    // «⋯» de cada fila de la lista por defecto
    const nF = m.lista.nFilas;
    for (let i = 0; i < nF; i++) {
      const sel = `tr.jobs-fila:nth-of-type(${i + 1})`;
      const tr = (await page.$$('tr.jobs-fila'))[i];
      const t = tr && (await tr.$('.overflow-trigger'));
      if (t && (await t.isVisible())) {
        await t.scrollIntoViewIfNeeded();
        await t.click(); await page.waitForTimeout(250);
        m.lista.filas[i].menu = await page.$$eval('.overflow-menu [role="menuitem"], .overflow-sheet [role="menuitem"]', (els) => els.map((e) => e.textContent.trim().replace(/\s+/g, ' ')));
        await page.keyboard.press('Escape'); await page.waitForTimeout(200);
      } else m.lista.filas[i].menu = null;
    }
    await page.evaluate(() => scrollTo(0, 0));
    await page.screenshot({ path: path.join(OUT, `${w}-lista-por-hacer.png`) });
    await page.screenshot({ path: path.join(OUT, `${w}-lista-por-hacer-entera.png`), fullPage: true });

    const tabs = await page.$$eval('.data-card-tab', (bs) => bs.map((b) => b.dataset.tab));
    for (const tab of tabs) {
      await page.click(`.data-card-tab[data-tab="${tab}"]`);
      await page.waitForTimeout(400);
      await page.evaluate(() => scrollTo(0, 0));
      const med = await page.evaluate(medirLista);
      m.pestanas[tab] = { nFilas: med.nFilas, filas: med.filas.map((f) => ({ titulo: f.titulo, pildora: f.pildora, citaPasada: f.citaPasada, botones: f.botones })) };
      await page.screenshot({ path: path.join(OUT, `${w}-pestana-${tab}.png`) });
    }

    for (const [estado, id] of Object.entries(FICHAS)) {
      await page.goto('https://yaqu.app/dashboard/#jobs', { waitUntil: 'networkidle' });
      await page.waitForSelector('.data-card-tab', { timeout: 20000 });
      await page.click(`.data-card-tab[data-tab="${estado}"]`);
      await page.waitForTimeout(300);
      const abierto = await page.evaluate((jid) => {
        const clic = (tr) => { const b = [...tr.querySelectorAll('button')].find((x) => x.textContent.trim() === 'Ver detalle'); if (b) { b.click(); return true; } return false; };
        for (const tr of document.querySelectorAll('tr.jobs-fila')) {
          if ((tr.dataset.id == jid || tr.dataset.jobId == jid || tr.innerHTML.includes(`#${jid}`)) && clic(tr)) return 'por-id';
        }
        const tr = document.querySelector('tr.jobs-fila');
        if (tr && clic(tr)) return 'primera-de-la-pestana';
        return null;
      }, id);
      if (!abierto) { m.fichas[estado] = { error: 'no encontré la fila' }; continue; }
      await page.waitForSelector('.detail-page', { timeout: 20000 });
      await page.waitForSelector('.detail-page .status-pill', { timeout: 20000 }).catch(() => {});
      await page.waitForTimeout(1500);
      m.fichas[estado] = { como: abierto, ...(await page.evaluate(medirFicha)) };
      await page.screenshot({ path: path.join(OUT, `${w}-ficha-${estado}.png`) });
      await page.screenshot({ path: path.join(OUT, `${w}-ficha-${estado}-entera.png`), fullPage: true });
      const foto = (estado === 'terminado' || estado === 'agendado') ? path.join(OUT, `${w}-ficha-${estado}-menu.png`) : null;
      m.fichas[estado].menu = await abrirMenu(page, '.detail-page', foto);
    }
    await ctx.close();
  }
} finally {
  await browser.close();
}
medida.abortadas = abortadas;
fs.writeFileSync(path.join(OUT, 'medida.json'), JSON.stringify(medida, null, 2));
console.log(`hecho · no-GET abortadas: ${abortadas} · ${path.join(OUT, 'medida.json')}`);
