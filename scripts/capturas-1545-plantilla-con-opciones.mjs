// scripts/capturas-1545-plantilla-con-opciones.mjs — SCRUM-1545d
//
// Recorre en el panel REAL, con datos inventados y un servidor de pega que no manda nada a nadie: ficha con 3 opciones →
// guardar como plantilla → lista de Plantillas → «Usar» → presupuesto rápido relleno. No pulsa «Enviar».
//   node scripts/capturas-1545-plantilla-con-opciones.mjs <carpeta de salida>
import fs from 'node:fs';
import path from 'node:path';
import http from 'node:http';
import { fileURLToPath } from 'node:url';
import puppeteer from 'puppeteer-core';
import { lanzarNavegador } from './_navegador.mjs';
import { levantarServidor } from './_servidor.mjs';
import { TIPOS_DE_FUENTE, esperarFuentes } from './_hojas-del-panel.mjs';
import { FUENTE_MEDIDOR, INTERACTIVOS } from './_medidor-de-toque.mjs';

const PUBLICO = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', 'public');
const SALIDA = process.argv[2];
if (!SALIDA) { console.error('Falta la carpeta de salida.'); process.exit(2); }
fs.mkdirSync(SALIDA, { recursive: true });

const nivel = (id, label, price, description) => ({ id, label, description, recommended: id === 'better', total: Math.round(price * 121) / 100, lines: [{ concept: 'Instalación eléctrica de la cocina', qty: 1, price, tax: 0.21 }] });
const TIERS = [nivel('good', 'Básico', 850, 'Material estándar'), nivel('better', 'Estándar', 1240.5, 'Marcas + garantía de 2 años'), nivel('best', 'Premium', 8264.46, 'Domótica y garantía de 5 años')];
const QUOTE = {
  id: 1, number: 12, quoteNumber: 12, revision: 0, numeroConRevision: 'P12', revisiones: [], vigenteId: 1, status: 'sent', archivedAt: null, total: '1501.01', currency: 'EUR', payToken: 'tok',
  createdAt: '2026-12-20T10:00:00Z', updatedAt: '2026-12-20T10:00:00Z', lines: TIERS[1].lines, tiers: TIERS, invoices: [], clausulasExcluidas: [], hasCustomPlan: false, decision: { paymentTerms: 'FIFTY_FIFTY' }, // como quoteAdmin.ts: el cobro va en `decision`
 
  customer: { id: 3, name: 'Cliente de Prueba', phone: '34000000002', email: 'cliente@ejemplo.invalid', tieneNumeroDeContacto: true },
};
const ME = { id: 1, email: 'demo@yaqu.app', name: 'Ejemplo', plan: 'pro', userRole: 'admin', isOwner: true, merchantName: 'Ejemplo', onboardingCompleted: true, subscriptionStatus: 'active', voiceEnabled: false, modoEmision: 'fiscal' };
let plantillas = []; let escrito = [];
const srv = http.createServer((req, res) => {
  const json = (o, s = 200) => { res.writeHead(s, { 'content-type': 'application/json' }); res.end(JSON.stringify(o)); };
  const u = req.url.split('?')[0];
  if (u === '/admin/templates' && req.method === 'POST') {
    let b = ''; req.on('data', (d) => { b += d; }); req.on('end', () => { const t = { id: 9, updatedAt: '2026-12-24T04:00:00Z', ...JSON.parse(b) }; escrito.push(t); plantillas = [t, ...plantillas]; json(t, 201); });
    return undefined;
  }
  if (u === '/admin/me') return json(ME);
  if (u === '/admin/merchant') return json({ id: 1, name: 'Ejemplo', defaultCurrency: 'EUR' });
  if (u === '/admin/quotes/1') return json(QUOTE);
  if (u === '/admin/templates') return json(plantillas);
  if (u.startsWith('/admin/')) { if (req.method !== 'GET') escrito.push({ ruta: u }); return json({ items: [], rows: [], data: [], members: [{ id: null, name: 'Ejemplo', role: 'admin' }] }); }
  const f = path.join(PUBLICO, u.replace(/^\//, ''));
  if (!fs.existsSync(f) || !fs.statSync(f).isFile()) { res.writeHead(404); return res.end('no'); }
  const ext = path.extname(f);
  res.writeHead(200, { 'content-type': TIPOS_DE_FUENTE[ext] || `${{ '.css': 'text/css', '.js': 'application/javascript', '.svg': 'image/svg+xml' }[ext] || 'text/html'}; charset=utf-8` });
  return res.end(fs.readFileSync(f));
});
const puerto = await levantarServidor(srv, 0);
const nav = await lanzarNavegador(puppeteer, { headless: 'new' });
let mal = 0;
try {
  for (const ancho of [360, 390, 1280]) {
    plantillas = [{ id: 4, name: 'Revisión de caldera', currency: 'EUR', lines: [{ concept: 'Revisión', qty: 1, price: 60, tax: 0.21 }], tiers: null, updatedAt: '2026-12-10T10:00:00Z' }]; escrito = [];
    const pag = await nav.newPage();
    await pag.setBypassServiceWorker(true);
    pag.on('pageerror', (e) => { mal++; console.log(`${ancho} ERROR DE PÁGINA ${e.message || e}`); });
    const movil = ancho < 768;
    await pag.setViewport({ width: ancho, height: 900, isMobile: movil, hasTouch: movil });
    const foto = async (n) => {
      await pag.evaluate(() => Promise.all(document.getAnimations().map((a) => a.finished.catch(() => null))).then(() => true));
      await pag.screenshot({ path: path.join(SALIDA, `${n}-${ancho}.png`) });
      const d = await pag.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
      if (d > 0) { mal++; console.log(`${ancho} ${n} DESBORDA ${d}`); }
    };
    const pulsa = (sel, texto) => pag.evaluate((s, t) => {
      const b = [...document.querySelectorAll(s)].find((x) => x.textContent.includes(t) && x.getBoundingClientRect().width > 0);
      if (!b) throw new Error(`CIEGO: no veo «${t}»`);
      b.scrollIntoView({ block: 'center', behavior: 'instant' }); b.click();
    }, sel, texto);
    await pag.goto(`http://127.0.0.1:${puerto}/dashboard/index.html#quotes-detail/1`, { waitUntil: 'networkidle0' });
    await esperarFuentes(pag);
    await pag.evaluate(FUENTE_MEDIDOR);
    const toque = await pag.evaluate(async (sel) => {
      const b = [...document.querySelectorAll('button')].find((x) => x.textContent.includes('Guardar como plantilla'));
      return window.__areaDeToque(b, sel, { scroll: true });
    }, INTERACTIVOS);
    await foto('1-ficha');
    await pulsa('button', 'Guardar como plantilla');
    await pag.waitForSelector('#tpl-op-nombre');
    await pag.type('#tpl-op-nombre', 'Cocina con 3 opciones');
    await foto('2-guardar');
    await pag.click('#tpl-op-guardar');
    await pag.waitForSelector('#tpl-op-nombre', { hidden: true, timeout: 5000 });
    await pag.evaluate(() => window.scrollTo(0, 0));
    await foto('3-guardada');
    await pag.evaluate(() => window.renderAppView('templates'));
    await pag.waitForFunction(() => [...document.querySelectorAll('td')].some((t) => t.textContent.includes('Cocina con 3 opciones')), { timeout: 5000 });
    await foto('4-plantillas');
    await pulsa('tr button', 'Usar');
    await pag.waitForSelector('#qq-modal-backdrop');
    await foto('5-usar');
    const v = await pag.evaluate(() => ({
      modo: document.querySelector('.qq-mode-btn.is-active').dataset.mode, concepto: document.getElementById('qq-tier-concept').value,
      precios: [...document.querySelectorAll('.qq-tier-price')].map((x) => x.value), incluye: [...document.querySelectorAll('.qq-tier-includes')].map((x) => x.value),
      iva: document.getElementById('qq-iva').value, cobro: document.querySelector('.qq-terms input:checked').value,
      cuentas: [0, 1, 2].map((i) => document.getElementById(`qq-tier-cuenta-${i}`).textContent),
    }));
    await pag.evaluate(() => document.getElementById('qq-tier-concept').scrollIntoView({ block: 'start', behavior: 'instant' }));
    await foto('6-usar-opciones');
    console.log(ancho, JSON.stringify({ toqueDelBoton: toque.tocable, escrituras: escrito.map((e) => e.ruta || `plantilla con ${e.tiers.length} opciones`), ...v }));
    await pag.close();
  }
} finally { await nav.close(); srv.close(); }
console.log(`problemas: ${mal}`);
process.exit(mal ? 1 : 0);
