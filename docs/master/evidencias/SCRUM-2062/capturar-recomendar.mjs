// SCRUM-2062 · banco de capturas y medidas del botón «Recomendar a {Negocio}» y de su tarjeta de Ajustes.
// Uso: node docs/master/evidencias/SCRUM-2062/capturar-recomendar.mjs <carpeta-salida>
// Monta la página del cliente REAL (el router de `dist/`, con `prisma` sustituido por datos FALSOS del
// merchant demo, id 1) y el panel REAL (`public/`, con `/admin/*` contestado por este banco). Nada sale de
// esta máquina ni toca ninguna base. A 390 y 1440:
//   · firma → «Acepto sin firmar» → «Firmar y aceptar» → MIDE el éxito pintado: texto, href, alto, y que
//     pulsar «Recomendar» no pide NADA a este servidor;
//   · «Ya aceptaste…» con el botón debajo;
//   · Ajustes › Tu página pública: desmarca la casilla, escribe un detalle, pulsa Guardar y enseña lo que
//     la pantalla PIDE al servidor.
// Contraste de cada texto con su fondo, con CONTROL: un gris sembrado (2,3:1) tiene que salir rojo.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import express from 'express';
import puppeteer from 'puppeteer-core';

const AQUI = path.dirname(fileURLToPath(import.meta.url));
const ARBOL = path.resolve(AQUI, '../../../..');
const [, , SALIDA] = process.argv;
if (!SALIDA) { console.error('uso: capturar-recomendar.mjs <salida>'); process.exit(2); }
const imp = (r) => import(pathToFileURL(path.join(ARBOL, r)).href);
const { lanzarNavegador } = await imp('scripts/_navegador.mjs');
const { prisma } = await imp('dist/core/db/prisma.js');
const { quoteDecisionLandingRouter } = await imp('dist/modules/system/app/routes/quoteDecisionLanding.routes.js');

const TOKEN = 'abcdef0123456789abcdef0123456789';
let flags = null;
let estado = 'sent';
const MERCHANT = () => ({
  id: 1, email: 'demo@yaqu.app', flags, name: 'Fontanería Demo', legalName: null, logoUrl: null, address: null,
  country: 'ES', brandColor: null, brandAccentColor: null, whatsappPhone: '+34 600 00 00 00', timezone: 'Europe/Madrid',
  slug: 'fontaneria-demo', clausulasPresupuesto: null, llevaLibrosPorSii: null,
});
prisma.quote.findUnique = async () => ({
  id: 9, quoteNumber: 12, currency: 'EUR', total: 242, status: estado, createdAt: new Date('2026-12-10T10:00:00Z'),
  validUntil: null, paymentTerms: 'FULL', customBillingPlan: null, discountGlobalAmount: null,
  acceptedAt: estado === 'accepted' ? new Date('2026-12-12T10:00:00Z') : null, rejectedAt: null,
  merchant: MERCHANT(), customer: { name: 'Cliente' },
  lines: [{ concept: 'Cambio de grifo de cocina', qty: 1, price: 200, tax: 0.21 }],
});
prisma.quote.count = async () => 0;

const pedidos = [];
const app = express();
app.use((req, _res, next) => { pedidos.push(`${req.method} ${req.path}`); next(); });
app.use(express.json());
app.post(`/quote/${TOKEN}/decision`, (_req, res) => res.json({ ok: true }));
app.use('/pay', quoteDecisionLandingRouter);
const PERFIL = () => ({
  id: 1, name: 'Fontanería Demo', legalName: 'Fontanería Demo SL', email: 'demo@yaqu.app', country: 'ES',
  defaultCurrency: 'EUR', whatsappPhone: '+34600000000', slug: 'fontaneria-demo', publicProfileEnabled: false,
  profileZones: ['Chamberí'], profileYears: 12, viasDeCobro: {}, flags,
  recomendarTrasFirmar: { mostrar: !(flags && flags.RECOMENDAR_TRAS_FIRMAR && flags.RECOMENDAR_TRAS_FIRMAR.mostrar === false), detalle: flags?.RECOMENDAR_TRAS_FIRMAR?.detalle || null },
});
const guardado = [];
app.get('/admin/me', (_q, r) => r.json({ id: 1, email: 'demo@yaqu.app', name: 'Fontanería Demo', plan: 'pro', role: 'admin', userRole: 'admin', isOwner: true, onboardingCompleted: true }));
app.get('/admin/merchant', (_q, r) => r.json(PERFIL()));
app.put('/admin/merchant/recomendacion', (q, r) => {
  guardado.push(JSON.stringify(q.body));
  flags = { RECOMENDAR_TRAS_FIRMAR: { mostrar: q.body.mostrar, detalle: q.body.detalle || null } };
  r.json({ recomendarTrasFirmar: PERFIL().recomendarTrasFirmar });
});
app.use('/admin', (_q, r) => r.json({ items: [], rows: [], data: [], month: { total: 0 }, channel: {} }));
app.use(express.static(path.join(ARBOL, 'public')));
const srv = await new Promise((ok) => { const s = app.listen(0, '127.0.0.1', () => ok(s)); });
const BASE = `http://127.0.0.1:${srv.address().port}`;
fs.mkdirSync(SALIDA, { recursive: true });

const MEDIR = (sel) => {
  const R = document.querySelector(sel);
  const num = (c) => { const m = c.match(/[\d.]+/g).map(Number); return { r: m[0], g: m[1], b: m[2], a: m.length > 3 ? m[3] : 1 }; };
  const lum = ({ r, g, b }) => { const f = (v) => { v /= 255; return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; }; return 0.2126 * f(r) + 0.7152 * f(g) + 0.0722 * f(b); };
  const fondoDe = (el) => { for (let e = el; e; e = e.parentElement) { const s = getComputedStyle(e); if (s.backgroundImage !== 'none') return null; const c = num(s.backgroundColor); if (c.a === 1) return c; } return { r: 255, g: 255, b: 255 }; };
  const sembrado = document.createElement('p'); sembrado.textContent = 'sembrado'; sembrado.style.cssText = 'color:#aaa;background:#fff;font-size:14px'; R.append(sembrado);
  const filas = [];
  const w = document.createTreeWalker(R, NodeFilter.SHOW_TEXT);
  for (let n = w.nextNode(); n; n = w.nextNode()) {
    const t = n.textContent.replace(/\s+/g, ' ').trim(); const el = n.parentElement;
    const s = getComputedStyle(el); const caja = el.getBoundingClientRect();
    if (!t || !caja.width || s.visibility === 'hidden') continue;
    const fondo = fondoDe(el); if (!fondo) continue;
    const [a, b] = [lum(num(s.color)), lum(fondo)].sort((x, y) => y - x);
    const px = parseFloat(s.fontSize); const grande = px >= 24 || (px >= 18.66 && Number(s.fontWeight) >= 700);
    filas.push({ t: t.slice(0, 50), ratio: Math.round(((a + 0.05) / (b + 0.05)) * 100) / 100, pide: grande ? 3 : 4.5, sembrado: el === sembrado });
  }
  sembrado.remove();
  return { textos: filas.filter((f) => !f.sembrado).length, ciego: !filas.some((f) => f.sembrado && f.ratio < f.pide),
    rojos: filas.filter((f) => !f.sembrado && f.ratio < f.pide), doc: document.documentElement.scrollWidth, ancho: innerWidth };
};

const nav = await lanzarNavegador(puppeteer, {});
const informe = [];
let mal = 0;
try {
  for (const ancho of [390, 1440]) {
    const vista = { width: ancho, height: ancho < 600 ? 844 : 900, deviceScaleFactor: ancho < 600 ? 2 : 1 };
    // 1 · tras firmar
    flags = null; estado = 'sent';
    let page = await nav.newPage(); await page.setViewport(vista);
    const errores = []; page.on('pageerror', (e) => errores.push(e.message));
    await page.goto(`${BASE}/pay/quote/${TOKEN}`, { waitUntil: 'networkidle0' });
    await page.click('#no-sig-check'); await page.click('#btn-accept');
    await page.waitForSelector('.btn-recomendar', { timeout: 8000 });
    const exito = await page.evaluate(() => { const a = document.querySelector('.btn-recomendar'); const c = a.getBoundingClientRect();
      return { texto: a.textContent.trim(), href: a.href, alto: Math.round(c.height), sub: document.querySelector('.recomendar-sub')?.textContent || null, target: a.target }; });
    const antes = pedidos.length;
    await page.setRequestInterception(true);
    page.on('request', (r) => (r.url().startsWith(BASE) ? r.continue() : r.abort()));
    // La pestaña que abre el enlace (wa.me, fuera de esta máquina) se cierra sin cargar. Solo durante el clic.
    const popups = [];
    const cerrar = async (t) => { popups.push(t.url()); const p = await t.page().catch(() => null); if (p) await p.close().catch(() => {}); };
    nav.on('targetcreated', cerrar);
    await page.click('.btn-recomendar'); await new Promise((r) => setTimeout(r, 800));
    nav.off('targetcreated', cerrar);
    exito.abrio = popups;
    const tras = pedidos.slice(antes);
    // El confeti se borra solo a los 4,2 s (`fireConfetti`): la foto, después, para que se vea el botón.
    await page.waitForFunction(() => !document.querySelector('.confetti-piece'), { timeout: 10000 });
    const m1 = await page.evaluate(MEDIR, '.card');
    await page.screenshot({ path: path.join(SALIDA, `recomendar-2062-tras-firmar-${ancho}.png`), fullPage: true });
    await page.close();
    informe.push({ caso: `tras-firmar-${ancho}`, exito, pedidosAlPulsar: tras, errores, contraste: m1 });
    // Se juzga lo que va a la página o a la API. `/sw.js` lo pide el service worker que registra el PANEL
    // (`dashboard/index.html`) en este mismo navegador desde el caso de Ajustes anterior: sale en la lista
    // cruda, que se imprime entera, pero no es del clic.
    const delClic = tras.filter((p) => /\s\/(pay|quote|admin)\b/.test(p));
    if (exito.alto < 44 || delClic.length || errores.length || m1.ciego || m1.doc > m1.ancho) mal++;
    // 2 · ya aceptaste
    estado = 'accepted';
    page = await nav.newPage(); await page.setViewport(vista);
    await page.goto(`${BASE}/pay/quote/${TOKEN}`, { waitUntil: 'networkidle0' });
    const ya = await page.evaluate(() => { const a = document.querySelector('.btn-recomendar'); return a ? { texto: a.textContent.trim(), alto: Math.round(a.getBoundingClientRect().height), debajo: !!(document.querySelector('.status-ok').compareDocumentPosition(a) & 4) } : null; });
    const m2 = await page.evaluate(MEDIR, 'body');
    await page.screenshot({ path: path.join(SALIDA, `recomendar-2062-ya-aceptaste-${ancho}.png`), fullPage: true });
    await page.close();
    informe.push({ caso: `ya-aceptaste-${ancho}`, ya, contraste: m2 });
    if (!ya || !ya.debajo || ya.alto < 44 || m2.ciego || m2.doc > m2.ancho) mal++;
    // 3 · Ajustes
    flags = null;
    page = await nav.newPage(); await page.setViewport(vista);
    const errAj = []; page.on('pageerror', (e) => errAj.push(e.message));
    await page.goto(`${BASE}/dashboard/index.html`, { waitUntil: 'networkidle0' });
    await page.evaluate(() => window.renderAppView('settings'));
    await page.waitForSelector('button[data-submenu="publica"]', { timeout: 8000 });
    await page.click('button[data-submenu="publica"]');
    await page.waitForSelector('#rec-mostrar', { timeout: 8000 });
    const inicial = await page.$eval('#rec-mostrar', (c) => c.checked);
    await page.click('#rec-mostrar');
    await page.type('#rec-detalle', 'Si vienes de parte de un cliente, el desplazamiento no se cobra.');
    await page.click('#rec-guardar');
    await page.waitForFunction(() => /Guardado/.test(document.querySelector('#rec-guardar').nextElementSibling.textContent), { timeout: 8000 });
    const tarjeta = await page.evaluate(() => { const c = document.querySelector('#rec-mostrar').closest('.customers-card'); c.scrollIntoView({ block: 'start' });
      const h = (el) => Math.round(el.getBoundingClientRect().height);
      // La zona de toque de la casilla es su ETIQUETA (envuelve el input y el texto).
      return { titulo: c.querySelector('h2').textContent, casillaTrasGuardar: c.querySelector('#rec-mostrar').checked,
        altoCasilla: h(c.querySelector('#rec-mostrar').closest('label')), altoGuardar: h(c.querySelector('#rec-guardar')), altoDetalle: h(c.querySelector('#rec-detalle')), mensaje: c.querySelector('#rec-guardar').nextElementSibling.textContent }; });
    await page.evaluate(() => document.querySelector('#rec-mostrar').closest('.customers-card').scrollIntoView({ block: 'start' }));
    await page.screenshot({ path: path.join(SALIDA, `recomendar-2062-ajustes-${ancho}.png`) });
    await page.close();
    informe.push({ caso: `ajustes-${ancho}`, inicialMarcada: inicial, tarjeta, pidio: guardado.splice(0), errores: errAj });
    if (!inicial || tarjeta.casillaTrasGuardar || tarjeta.altoCasilla < 44 || tarjeta.altoGuardar < 44 || errAj.length) mal++;
  }
} finally {
  await nav.close(); srv.close();
}
console.log(JSON.stringify(informe, null, 1));
console.log(`POBLACION=${informe.length} casos · MAL=${mal}`);
process.exit(mal ? 1 : 0);
