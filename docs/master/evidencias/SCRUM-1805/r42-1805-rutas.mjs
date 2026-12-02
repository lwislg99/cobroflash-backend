// Sonda r42 de SCRUM-1805 (b): ¿cada una de las cinco acciones llama a SU ruta en yaqu.app?
// TODO no-GET se responde DENTRO del navegador (409 falso) y nunca sale a la red: cero escrituras.
// Solo se sustituyen GET (se leen de verdad con la cookie de +qa y se retocan antes de servirlos).
// Uso: node sonda1805.mjs   (lee la cookie de C:/Users/Admin/.yaqu-qa-sesion.txt; no la imprime)
import { createRequire } from 'node:module';
import fs from 'node:fs';
const require = createRequire('D:/MILLONARIO/cobroFlash/cobroflash-backend/package.json');
const puppeteer = require('puppeteer-core');

const BASE = 'https://yaqu.app';
const CHROME = 'C:/Users/Admin/AppData/Local/ms-playwright/chromium-1223/chrome-win64/chrome.exe';
const linea = fs.readFileSync('C:/Users/Admin/.yaqu-qa-sesion.txt', 'utf8').trim();
const cookie = { name: linea.slice(0, linea.indexOf('=')), value: linea.slice(linea.indexOf('=') + 1) };
const SALIDA = process.argv[2] || '.';
const QUOTE = 206, JOB = 77, ALB = 56;

async function getReal(path) {
  const r = await fetch(BASE + path, { headers: { cookie: `${cookie.name}=${cookie.value}`, accept: 'application/json' }, redirect: 'manual' });
  return { status: r.status, text: await r.text() };
}

// Un token en la ruta se tapa en lo que se imprime (el repo es público).
const tapar = (p, token) => token ? p.split(token).join('<token>') : p;

async function caso({ nombre, url, overrides = {}, accion, esperado, token = null, viewport = { width: 1280, height: 900 } }) {
  const browser = await puppeteer.launch({ executablePath: CHROME, headless: true, args: ['--no-first-run'] });
  const noGet = [];
  const sustituidos = [];
  try {
    const page = await browser.newPage();
    await page.setViewport(viewport);
    await page.setBypassServiceWorker(true);
    await page.setCookie({ ...cookie, domain: 'yaqu.app', path: '/', secure: true, httpOnly: true });
    page.on('dialog', (d) => d.accept().catch(() => {}));
    await page.setRequestInterception(true);
    page.on('request', async (req) => {
      const m = req.method();
      const u = new URL(req.url());
      if (m !== 'GET' && m !== 'HEAD' && m !== 'OPTIONS') {
        noGet.push(`${m} ${u.host === 'yaqu.app' ? '' : u.host}${tapar(u.pathname, token)}`);
        return req.respond({ status: 409, contentType: 'application/json', body: JSON.stringify({ error: 'sonda_r42_sin_red', message: 'sonda r42: no salió a la red' }) });
      }
      const ov = u.host === 'yaqu.app' ? overrides[u.pathname] : null;
      if (ov) {
        const real = await getReal(u.pathname + u.search);
        let body = real.text;
        try { const j = JSON.parse(body); ov(j); body = JSON.stringify(j); sustituidos.push(`${u.pathname} (real ${real.status}, retocado)`); }
        catch (e) { sustituidos.push(`${u.pathname} (real ${real.status}, NO JSON: sin retocar)`); }
        return req.respond({ status: real.status, contentType: 'application/json', body });
      }
      return req.continue();
    });
    await page.goto(url, { waitUntil: 'networkidle2', timeout: 60000 });
    await new Promise((r) => setTimeout(r, 1500));
    const antes = noGet.length;
    const pulsado = await accion(page);
    await new Promise((r) => setTimeout(r, 2500));
    const tras = noGet.slice(antes);
    const ok = tras.some((x) => x === esperado);
    await page.screenshot({ path: `${SALIDA}/${nombre}.png` });
    return { nombre, pulsado, esperado, ok, noGetTrasClic: tras, noGetAntesDelClic: noGet.slice(0, antes), sustituidos };
  } finally {
    await browser.close();
  }
}

const meFiscal = (j) => { j.modoEmision = 'fiscal'; j.motivoSinEmision = null; };
const clicPorSelector = (sel) => async (page) => {
  const el = await page.$(sel);
  if (!el) return `NO ENCONTRADO: ${sel}`;
  const txt = await page.evaluate((e) => (e.textContent || '').trim(), el);
  await page.evaluate((e) => e.click(), el);
  return `${sel} «${txt}»`;
};
const clicPorTexto = (texto) => async (page) => {
  const r = await page.evaluate((t) => {
    const b = [...document.querySelectorAll('button')].find((x) => (x.textContent || '').includes(t) && x.offsetParent !== null);
    if (!b) return null;
    b.click();
    return (b.textContent || '').trim();
  }, texto);
  return r ? `button «${r}»` : `NO ENCONTRADO: botón con «${texto}»`;
};

const resultados = [];

if (process.env.SONDA_CONTROL === '1') {
  // Control negativo: C3 con el /admin/me REAL (receipt). El botón no debe existir y ok debe ser false.
  const r = await caso({ nombre: 'C3-control-receipt', url: `${BASE}/dashboard/#quotes-detail/${QUOTE}`,
    accion: clicPorSelector('#btn-generate-invoice'), esperado: `POST /admin/quotes/${QUOTE}/invoice` });
  console.log(JSON.stringify(r));
  process.exit(0);
}

// C3 · POST /admin/quotes/:id/invoice — presupuesto aceptado, FULL_UPFRONT, sin facturas (tal cual).
resultados.push(await caso({
  nombre: 'C3', url: `${BASE}/dashboard/#quotes-detail/${QUOTE}`,
  overrides: { '/admin/me': meFiscal },
  accion: clicPorSelector('#btn-generate-invoice'), esperado: `POST /admin/quotes/${QUOTE}/invoice`,
}));

// C4 · POST /admin/quotes/:id/invoice-manual — el mismo, con condiciones MANUAL.
resultados.push(await caso({
  nombre: 'C4', url: `${BASE}/dashboard/#quotes-detail/${QUOTE}`,
  overrides: {
    '/admin/me': meFiscal,
    [`/admin/quotes/${QUOTE}`]: (q) => { q.paymentTerms = 'MANUAL'; if (q.decision) q.decision.paymentTerms = 'MANUAL'; q.hasCustomPlan = false; },
  },
  accion: clicPorSelector('#btn-generate-invoice'), esperado: `POST /admin/quotes/${QUOTE}/invoice-manual`,
}));

// C2 · POST /admin/jobs/:id/collect-rest — el trabajo, terminado y con resto.
resultados.push(await caso({
  nombre: 'C2', url: `${BASE}/dashboard/#jobs-detail/${JOB}`,
  overrides: {
    '/admin/me': meFiscal,
    [`/admin/jobs/${JOB}`]: (j) => { const t = j.job || j; t.status = 'terminado'; },
  },
  accion: clicPorSelector('button[data-accion="cta"]'), esperado: `POST /admin/jobs/${JOB}/collect-rest`,
}));

// C7 · POST /admin/albaranes/:id/convertir-en-factura — albarán firmado, sin valorar, con presupuesto.
resultados.push(await caso({
  nombre: 'C7', url: `${BASE}/dashboard/#albaran-detail/${ALB}`,
  overrides: {
    '/admin/me': meFiscal,
    [`/admin/albaranes/${ALB}`]: (a) => {
      const x = a.albaran || a;
      x.estado = 'firmado'; x.modoValoracion = 'SIN_VALORAR'; x.estadoFacturacion = 'sin_facturar';
      if (!x.quote) x.quote = { id: QUOTE, number: 5, numeroVisible: '#5', total: 1.21, currency: 'EUR' };
    },
  },
  accion: clicPorTexto('Facturar con el presupuesto'), esperado: `POST /admin/albaranes/${ALB}/convertir-en-factura`,
}));

// C1 · POST /quote/:token/decision — la página pública del cliente. Token por argumento de entorno
// (lo busca otra orden por GET); aquí solo se tapa al imprimir.
const tokenC1 = process.env.SONDA_TOKEN_C1 || null;
if (tokenC1) {
  resultados.push(await caso({
    nombre: 'C1', url: `${BASE}/pay/quote/${tokenC1}`, token: tokenC1, viewport: { width: 390, height: 844 },
    accion: async (page) => {
      const chk = await page.$('#no-sig-check');
      if (chk) await page.evaluate((e) => { e.checked = true; e.dispatchEvent(new Event('change', { bubbles: true })); }, chk);
      return (chk ? '#no-sig-check marcado · ' : '#no-sig-check NO ENCONTRADO · ') + await clicPorSelector('#btn-accept')(page);
    },
    esperado: 'POST /quote/<token>/decision',
  }));
} else {
  resultados.push({ nombre: 'C1', ok: null, nota: 'sin token: no se corrió' });
}

fs.writeFileSync(`${SALIDA}/sonda1805.json`, JSON.stringify(resultados, null, 2));
for (const r of resultados) console.log(JSON.stringify(r));
