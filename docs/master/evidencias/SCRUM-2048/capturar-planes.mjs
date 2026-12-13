// SCRUM-2048 d · banco de capturas de /precios.html y de la pantalla de Planes del panel, a 390 y 1440.
// Uso: node docs/master/evidencias/SCRUM-2048/capturar-planes.mjs <carpeta-salida> <sufijo> [arbol]
// Sirve `public/` del árbol y contesta `/admin/*` con lo mínimo para que arranque el panel REAL. La forma de
// `/admin/billing/plans` es la de subscriptions.routes.ts; `/public/founding-status`, la medida en yaqu.app el
// 13-dic-2026 (20 plazas, 0 vendidas). Nada sale de esta máquina.
// Además de la foto MIDE, sobre la página pintada: desborde horizontal, texto cortado, alto de toque de los
// botones y el contraste de cada texto contra el primer fondo opaco de debajo (aquí los fondos son planos).
// Al final PULSA «Suscribirme» en mensual y en anual y enseña lo que la pantalla PIDE al servidor (aquí nadie cobra:
// contesta este banco). Con SOLO_PULSAR=1 hace solo eso; con otro árbol como tercer argumento, se compara con el de antes.
// Con CONTROL: un texto gris sembrado (2,3:1) tiene que salir rojo, o el medidor está ciego.
import fs from 'node:fs';
import path from 'node:path';
import http from 'node:http';
import { fileURLToPath, pathToFileURL } from 'node:url';
import puppeteer from 'puppeteer-core';

const AQUI = path.dirname(fileURLToPath(import.meta.url));
const [, , SALIDA, SUFIJO = 'd', ARBOL = path.resolve(AQUI, '../../../..')] = process.argv;
if (!SALIDA) { console.error('uso: capturar-planes.mjs <salida> <sufijo> [arbol]'); process.exit(2); }
const { lanzarNavegador } = await import(pathToFileURL(path.join(ARBOL, 'scripts/_navegador.mjs')).href);
const PUBLIC = path.join(ARBOL, 'public');
const TIPOS = { '.css': 'text/css', '.js': 'text/javascript', '.html': 'text/html', '.png': 'image/png', '.json': 'application/json', '.svg': 'image/svg+xml', '.woff2': 'font/woff2', '.webp': 'image/webp' };
const FOUNDING = { price: 9.9, seatsTotal: 20, seatsLeft: 20, taken: 0 };
const PRO = [{ id: 'pro', label: 'Pro', price: 19.9, priceAnnual: 199, currency: 'EUR' }];
let plan = 'trial';
const pedido = [];
const json = (res, o) => { res.writeHead(200, { 'Content-Type': 'application/json' }); res.end(JSON.stringify(o)); };
const srv = http.createServer((req, res) => {
  let p = decodeURIComponent(req.url.split('?')[0]);
  if (p === '/public/founding-status') return json(res, FOUNDING);
  if (p === '/admin/me') return json(res, { id: 1, email: 'qa@ejemplo.test', name: 'Taller QA', plan, role: 'admin', userRole: 'admin', isOwner: true, onboardingCompleted: true, subscriptionStatus: null });
  if (p === '/admin/billing/plans') return json(res, { currentPlan: plan, planExpiresAt: new Date(Date.now() + 9.5 * 864e5).toISOString(), suscripcionViva: plan !== 'trial', plans: PRO, founding: FOUNDING });
  if (p === '/admin/billing/checkout') { let d = ''; req.on('data', (t) => { d += t; }); req.on('end', () => { pedido.push(`${req.method} ${p} ${d}`); json(res, {}); }); return undefined; }
  if (p.startsWith('/admin/')) return json(res, { items: [], rows: [], data: [], partes: [], gastos: [] });
  if (p.endsWith('/')) p += 'index.html';
  const abs = path.join(PUBLIC, p);
  if (!abs.startsWith(PUBLIC) || !fs.existsSync(abs) || fs.statSync(abs).isDirectory()) { res.writeHead(404); return res.end('no'); }
  res.writeHead(200, { 'Content-Type': TIPOS[path.extname(abs)] || 'application/octet-stream' });
  res.end(fs.readFileSync(abs));
});
await new Promise((r) => srv.listen(0, '127.0.0.1', r));
const BASE = `http://127.0.0.1:${srv.address().port}`;
fs.mkdirSync(SALIDA, { recursive: true });

const MEDIR = (raiz) => {
  const R = document.querySelector(raiz);
  const num = (c) => { const m = c.match(/[\d.]+/g).map(Number); return { r: m[0], g: m[1], b: m[2], a: m.length > 3 ? m[3] : 1 }; };
  const lum = ({ r, g, b }) => { const f = (v) => { v /= 255; return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; }; return 0.2126 * f(r) + 0.7152 * f(g) + 0.0722 * f(b); };
  const fondoDe = (el) => { for (let e = el; e; e = e.parentElement) { const s = getComputedStyle(e); if (s.backgroundImage !== 'none') return null; const c = num(s.backgroundColor); if (c.a === 1) return c; } return { r: 255, g: 255, b: 255 }; };
  const sembrado = document.createElement('p'); sembrado.textContent = 'sembrado'; sembrado.style.cssText = 'color:#aaa;background:#fff;font-size:14px'; R.append(sembrado);
  const filas = []; let degradados = 0;
  const w = document.createTreeWalker(R, NodeFilter.SHOW_TEXT);
  for (let n = w.nextNode(); n; n = w.nextNode()) {
    const t = n.textContent.replace(/\s+/g, ' ').trim(); const el = n.parentElement;
    const s = getComputedStyle(el); const caja = el.getBoundingClientRect();
    if (!t || !caja.width || s.visibility === 'hidden' || s.clipPath !== 'none' || el.closest('.oculto,.planes-oculto')) continue;
    const fondo = fondoDe(el); if (!fondo) { degradados += 1; continue; }
    const [a, b] = [lum(num(s.color)), lum(fondo)].sort((x, y) => y - x);
    const px = parseFloat(s.fontSize); const grande = px >= 24 || (px >= 18.66 && Number(s.fontWeight) >= 700);
    filas.push({ t: t.slice(0, 44), px, ratio: Math.round(((a + 0.05) / (b + 0.05)) * 100) / 100, pide: grande ? 3 : 4.5, sembrado: el === sembrado });
  }
  sembrado.remove();
  const salidos = [...R.querySelectorAll('*')].filter((e) => { const c = e.getBoundingClientRect(); return c.width > 1 && (c.right > innerWidth + 1 || c.left < -1); }).map((e) => e.className || e.tagName);
  const pisados = [...R.querySelectorAll('th,td,.cta,.planes-cta,.plan-p,.planes-precio')].filter((e) => e.scrollWidth > e.clientWidth + 1 && e.clientWidth).map((e) => `${e.className || e.tagName}: ${e.textContent.replace(/\s+/g, ' ').trim().slice(0, 30)}`);
  const toques = [...R.querySelectorAll('a,button')].map((e) => ({ t: e.textContent.replace(/\s+/g, ' ').trim().slice(0, 30), h: Math.round(e.getBoundingClientRect().height) })).filter((x) => x.h && x.h < 44);
  return { doc: document.documentElement.scrollWidth, textos: filas.filter((f) => !f.sembrado).length, degradados,
    ciego: !filas.some((f) => f.sembrado && f.ratio < f.pide), rojos: filas.filter((f) => !f.sembrado && f.ratio < f.pide),
    peor: filas.filter((f) => !f.sembrado).sort((x, y) => x.ratio / x.pide - y.ratio / y.pide)[0], salidos, pisados, toques };
};

const nav = await lanzarNavegador(puppeteer, {});
let mal = 0;
const errores = [];
try {
  for (const ancho of process.env.SOLO_PULSAR ? [] : [390, 1440]) {
    const casos = [
      { n: `precios-2048-${SUFIJO}-${ancho}`, url: '/precios.html', raiz: 'body' },
      { n: `planes-2048-${SUFIJO}-${ancho}`, url: '/dashboard/index.html', raiz: '#view-container', plan: 'trial' },
      { n: `planes-2048-${SUFIJO}-${ancho}-anual`, url: '/dashboard/index.html', raiz: '#view-container', plan: 'trial', anual: true },
      { n: `planes-2048-${SUFIJO}-${ancho}-ya-suscrito`, url: '/dashboard/index.html', raiz: '#view-container', plan: 'pro' },
    ];
    for (const c of casos) {
      plan = c.plan || 'trial';
      const page = await nav.newPage();
      page.on('pageerror', (e) => errores.push(`${c.n}: ${e.message}`));
      await page.setViewport({ width: ancho, height: ancho < 600 ? 844 : 900, deviceScaleFactor: ancho < 600 ? 2 : 1 });
      await page.goto(BASE + c.url, { waitUntil: 'networkidle0' });
      if (c.plan) {
        await page.evaluate(() => window.renderAppView('plans'));
        await page.waitForSelector('#view-container .planes, #view-container #toggle-annual', { timeout: 8000 });
        if (c.anual) await page.click('#toggle-annual');
      }
      await page.evaluate(() => document.fonts.ready);
      await new Promise((r) => setTimeout(r, 500));
      const m = await page.evaluate(MEDIR, c.raiz);
      // La página entera: se sube el alto de la ventana hasta que cabe (el panel puede tener su propio scroll).
      const alto = await page.evaluate(() => Math.max(document.documentElement.scrollHeight, ...[...document.querySelectorAll('body *')].map((e) => (/(auto|scroll)/.test(getComputedStyle(e).overflowY) ? e.scrollHeight : 0))));
      await page.setViewport({ width: ancho, height: Math.min(alto + 40, 6000), deviceScaleFactor: ancho < 600 ? 2 : 1 });
      await new Promise((r) => setTimeout(r, 400));
      await page.screenshot({ path: path.join(SALIDA, `${c.n}.png`) });
      await page.close();
      const rojo = m.ciego || m.rojos.length || m.salidos.length || m.pisados.length || m.toques.length || m.doc > ancho;
      if (rojo) mal += 1;
      console.log(`${rojo ? '🔴' : '✔'} ${c.n} · scrollWidth ${m.doc} · ${m.textos} textos (${m.degradados} sobre degradado, sin medir) · el más justo ${m.peor.ratio} de ${m.peor.pide} «${m.peor.t}»${m.ciego ? ' · 🔴 MEDIDOR CIEGO' : ''}`);
      for (const k of ['rojos', 'salidos', 'pisados', 'toques']) if (m[k].length) console.log(`   ${k}: ${JSON.stringify(m[k])}`);
    }
  }
  plan = 'trial';
  const page = await nav.newPage();
  await page.setViewport({ width: 1440, height: 900 });
  await page.goto(BASE + '/dashboard/index.html', { waitUntil: 'networkidle0' });
  await page.evaluate(() => window.renderAppView('plans'));
  await page.waitForSelector('#toggle-annual', { timeout: 8000 });
  for (const periodo of ['#toggle-monthly', '#toggle-annual']) {
    await page.click(periodo);
    await page.click('.plan-btn[data-plan="pro"]');
    await new Promise((r) => setTimeout(r, 400));
  }
  await page.close();
} finally { await nav.close(); srv.close(); }
const ESPERADO = ['POST /admin/billing/checkout {"plan":"pro","annual":false}', 'POST /admin/billing/checkout {"plan":"pro","annual":true}'];
const compraBien = JSON.stringify(pedido) === JSON.stringify(ESPERADO);
if (!compraBien) mal += 1;
console.log(`${compraBien ? '✔' : '🔴'} al pulsar «Suscribirme» (mensual, anual) la pantalla pide: ${JSON.stringify(pedido)}`);
for (const e of errores) console.log('🔴 error en la página · ' + e);
console.log(`capturas=${process.env.SOLO_PULSAR ? 0 : 8} · con algo que mirar=${mal} · errores=${errores.length}`);
process.exit(mal || errores.length ? 1 : 0);
