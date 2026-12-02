// Sonda r42-mini de SCRUM-1796 y SCRUM-1856b (S5, 2-dic-2026). Método recibo, cuenta +qa.
// TODO no-GET se responde DENTRO del navegador y nunca sale a la red: cero escrituras. Los GET van
// de verdad con la cookie de +qa, sin retocar. La cookie se lee de fuera del repo y no se imprime.
//   node r42-mini-1796-1856b.mjs <carpeta de salida>
import { createRequire } from 'node:module';
import fs from 'node:fs';
const require = createRequire('D:/MILLONARIO/cobroFlash/cobroflash-backend/package.json');
const puppeteer = require('puppeteer-core');

const BASE = 'https://yaqu.app';
const CHROME = 'C:/Users/Admin/AppData/Local/ms-playwright/chromium-1223/chrome-win64/chrome.exe';
const linea = fs.readFileSync('C:/Users/Admin/.yaqu-qa-sesion.txt', 'utf8').trim();
const cookie = { name: linea.slice(0, linea.indexOf('=')), value: linea.slice(linea.indexOf('=') + 1) };
const SALIDA = process.argv[2] || '.';
const PARTE = 25; // borrador de +qa (GET /admin/partes, 2-dic)
const LITERAL_1856B = 'No se ha podido transcribir ahora. Inténtalo de nuevo en unos segundos.'; // SCRUM-1656 c.22854

async function conPagina(viewport, respuestaNoGet, fn) {
  const browser = await puppeteer.launch({ executablePath: CHROME, headless: true, args: ['--no-first-run'] });
  const noGet = []; const ajenos = []; const errores = [];
  try {
    const page = await browser.newPage();
    await page.setViewport(viewport);
    await page.setBypassServiceWorker(true);
    await page.setCookie({ ...cookie, domain: 'yaqu.app', path: '/', secure: true, httpOnly: true });
    page.on('pageerror', (e) => errores.push(String(e.message || e).slice(0, 160)));
    await page.setRequestInterception(true);
    page.on('request', (req) => {
      const u = new URL(req.url());
      if (u.host !== 'yaqu.app' && !u.protocol.startsWith('data')) ajenos.push(u.host);
      const m = req.method();
      if (m !== 'GET' && m !== 'HEAD' && m !== 'OPTIONS') {
        noGet.push(`${m} ${u.pathname}`);
        const r = respuestaNoGet(m, u.pathname) ?? { status: 409, body: { error: 'sonda_r42_sin_red' } };
        return req.respond({ status: r.status, contentType: 'application/json', body: JSON.stringify(r.body) });
      }
      return req.continue();
    });
    return { ...(await fn(page)), noGet, ajenos: [...new Set(ajenos)], errores };
  } finally { await browser.close(); }
}

async function caso1796(ancho) {
  return conPagina({ width: ancho, height: 900 }, () => null, async (page) => {
    await page.goto(`${BASE}/dashboard/#home`, { waitUntil: 'networkidle2', timeout: 60000 });
    await page.waitForSelector('#btn-quick-quote', { timeout: 20000 });
    await page.evaluate(() => document.getElementById('btn-quick-quote').click());
    await page.waitForSelector('#qq-customer-input', { timeout: 10000 });
    await page.type('#qq-customer-input', 'Zqx sonda r42 1796');
    await page.waitForFunction(() => { const s = document.getElementById('qq-customer-new'); return s && s.style.display === 'block'; }, { timeout: 10000 });
    await new Promise((r) => setTimeout(r, 400));
    const m = await page.evaluate(() => {
      const tel = document.getElementById('qq-customer-phone');
      const fila = tel && tel.closest('.campo-telefono');
      const sel = fila && fila.querySelector('select.prefijo-pais');
      const caja = (e) => { if (!e) return null; const b = e.getBoundingClientRect(); return { w: Math.round(b.width), h: Math.round(b.height) }; };
      return {
        placeholder: tel ? tel.getAttribute('placeholder') : null,
        fila: !!fila, selector: !!sel,
        prefijo: sel ? sel.value : null,
        prefijoTexto: sel && sel.selectedOptions[0] ? sel.selectedOptions[0].textContent.trim() : null,
        cajaSelector: caja(sel), cajaTelefono: caja(tel), cajaFila: caja(fila),
        desborde: document.documentElement.scrollWidth > window.innerWidth,
      };
    });
    await page.screenshot({ path: `${SALIDA}/r42-1796-${ancho}.png` });
    return m;
  });
}

async function caso1856b(nombre, respuesta) {
  return conPagina({ width: 390, height: 900 }, (m, p) => (p === `/admin/partes/${PARTE}/dictado` ? respuesta : null), async (page) => {
    await page.goto(`${BASE}/dashboard/#parte-detail/${PARTE}`, { waitUntil: 'networkidle2', timeout: 60000 });
    await page.waitForSelector('[data-dictado-texto="1"]', { timeout: 20000 });
    await page.type('[data-dictado-texto="1"]', 'cambio de grifo y una hora de mano de obra');
    await page.evaluate(() => document.querySelector('[data-dictado-ordenar="1"]').click());
    await new Promise((r) => setTimeout(r, 2000));
    const m = await page.evaluate(() => {
      const sitio = document.querySelector('[data-dictado-aviso]');
      const avisos = sitio ? [...sitio.children].map((a) => ({ clase: a.className, rol: a.getAttribute('role'), marcas: [...a.attributes].map((x) => x.name).filter((n) => n.startsWith('data-dictado')), texto: a.textContent })) : null;
      return { avisos, noContesto: !!document.querySelector('[data-dictado-no-contesto]') };
    });
    await page.screenshot({ path: `${SALIDA}/r42-1856b-${nombre}.png` });
    return m;
  });
}

const out = {};
for (const ancho of [390, 1280]) out[`1796_${ancho}`] = await caso1796(ancho);
out['1856b_noContesto'] = await caso1856b('no-contesto', { status: 200, body: { ok: true, propuesta: { vacia: true, lineas: [] }, noContesto: true } });
out['1856b_control_vacia_sin_noContesto'] = await caso1856b('control-vacia', { status: 200, body: { ok: true, propuesta: { vacia: true, lineas: [] } } });
out['1856b_control_500'] = await caso1856b('control-500', { status: 500, body: { error: 'internal_error' } });
out.literal1856b = LITERAL_1856B;
fs.writeFileSync(`${SALIDA}/r42-mini-medida.json`, JSON.stringify(out, null, 2));
console.log(JSON.stringify(out, null, 2));
