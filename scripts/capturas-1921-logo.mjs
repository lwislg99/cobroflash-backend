// scripts/capturas-1921-logo.mjs — SCRUM-1921 · Ajustes › Marca con un logo elegido, y los PDF al lado
//
// Panel REAL servido por este banco, con datos inventados y sin red: nada se guarda ni se emite.
//   node scripts/capturas-1921-logo.mjs <carpeta de salida>
// Sube de verdad un logo con margen blanco, cambia entre las dos hojas y mide que la página no desborda, que cada
// opción se puede tocar (44 px) y que lo guardable es el logo recortado. Sale 1 si algo de eso falla.
import fs from 'node:fs';
import path from 'node:path';
import http from 'node:http';
import { fileURLToPath } from 'node:url';
import puppeteer from 'puppeteer-core';
import { lanzarNavegador } from './_navegador.mjs';
import { levantarServidor } from './_servidor.mjs';
import { TIPOS_DE_FUENTE, esperarFuentes } from './_hojas-del-panel.mjs';

const RAIZ = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const PUBLICO = path.join(RAIZ, 'public');
const SALIDA = process.argv[2];
if (!SALIDA) { console.error('Falta la carpeta de salida.'); process.exit(2); }
fs.mkdirSync(SALIDA, { recursive: true });

const ME = { id: 1, email: 'demo@yaqu.app', name: 'Ejemplo', plan: 'pro', role: 'admin', onboardingCompleted: true, subscriptionStatus: 'active', voiceEnabled: false, modoEmision: 'fiscal' };
const srv = http.createServer((req, res) => {
  const json = (o) => { res.writeHead(200, { 'content-type': 'application/json' }); res.end(JSON.stringify(o)); };
  const u = req.url.split('?')[0];
  if (u === '/admin/me') return json(ME);
  if (u === '/admin/merchant') return json({ id: 1, name: 'Ejemplo', country: 'ES', defaultCurrency: 'EUR' });
  if (u.startsWith('/admin/')) return json({ items: [], rows: [], data: [] });
  const f = path.join(PUBLICO, u.replace(/^\//, ''));
  if (!fs.existsSync(f) || !fs.statSync(f).isFile()) { res.writeHead(404); return res.end('no'); }
  const ext = path.extname(f);
  const tipo = TIPOS_DE_FUENTE[ext] || { '.css': 'text/css', '.js': 'application/javascript', '.svg': 'image/svg+xml' }[ext] || 'text/html';
  res.writeHead(200, { 'content-type': TIPOS_DE_FUENTE[ext] ? tipo : `${tipo}; charset=utf-8` });
  return res.end(fs.readFileSync(f));
});
const puerto = await levantarServidor(srv, 0);
const nav = await lanzarNavegador(puppeteer, { headless: 'new', args: ['--disable-dev-shm-usage'] });
let mal = 0;
try {
  for (const ancho of [390, 1280]) {
    const pag = await nav.newPage();
    pag.on('pageerror', (e) => { mal++; console.log(`${ancho} ERROR DE PÁGINA ${e.message || e}`); });
    await pag.setBypassServiceWorker(true);
    await pag.setViewport(ancho === 390 ? { width: 390, height: 844, isMobile: true, hasTouch: true } : { width: 1280, height: 900 });
    await pag.goto(`http://127.0.0.1:${puerto}/dashboard/index.html#settings`, { waitUntil: 'networkidle0' });
    await pag.waitForSelector('.logo-doc', { timeout: 15000 });
    await esperarFuentes(pag);
    // Abre la pestaña donde vive el logo (Marca), pulsando su botón.
    await pag.evaluate(() => { const b = Array.from(document.querySelectorAll('button,[role="tab"]')).find((x) => x.textContent.trim() === 'Marca'); if (b) b.click(); });
    // Un logo de 900 × 700 con un margen blanco grande alrededor.
    await pag.evaluate(async () => {
      const c = document.createElement('canvas'); c.width = 900; c.height = 700;
      const g = c.getContext('2d');
      g.fillStyle = '#fff'; g.fillRect(0, 0, 900, 700);
      g.fillStyle = '#b45309'; g.fillRect(150, 270, 160, 160);
      g.fillStyle = '#0f1c17'; g.font = 'bold 92px sans-serif'; g.fillText('LOGO', 340, 345); g.font = '52px sans-serif'; g.fillText('de prueba', 344, 415);
      const blob = await new Promise((r) => c.toBlob(r, 'image/png'));
      const dt = new DataTransfer(); dt.items.add(new File([blob], 'logo.png', { type: 'image/png' }));
      const sel = document.querySelector('.logo-doc').parentElement.querySelector('input[type=file]');
      sel.files = dt.files; sel.dispatchEvent(new Event('change'));
    });
    const puesto = await pag.evaluate(async () => {
      for (let n = 0; n < 100; n += 1) {
        const i = document.querySelector('.logo-doc__img');
        if (i && i.src && i.naturalWidth > 0) return true;
        await new Promise((r) => setTimeout(r, 100));
      }
      return false;
    });
    if (!puesto) throw new Error('el logo no ha llegado a la hoja en 10 segundos');
    for (const tipo of ['presupuesto', 'factura']) {
      await pag.evaluate((t) => { const r = document.querySelector(`input[name="logo-hoja"][value="${t}"]`); r.closest('label').click(); }, tipo);
      await new Promise((r) => setTimeout(r, 200));
      const v = await pag.evaluate(() => {
        const q = (s) => document.querySelector(s); const caja = (n) => n.getBoundingClientRect();
        const h = caja(q('.logo-doc__hoja')); const img = q('.logo-doc__img');
        return {
          hoja: [Math.round(h.width), Math.round(h.height)], logoGuardable: [img.naturalWidth, img.naturalHeight],
          caja: [caja(q('.logo-doc__caja')).width / h.width * 595.28, caja(q('.logo-doc__caja')).height / h.width * 595.28].map((x) => Math.round(x * 10) / 10),
          titulo: q('.logo-doc__titulo').textContent, alto: Math.min(...Array.from(document.querySelectorAll('.logo-doc .segmented-option')).map((n) => caja(n).height)),
          desborda: document.documentElement.scrollWidth - document.documentElement.clientWidth, fuera: h.right > document.documentElement.clientWidth,
        };
      });
      const nodo = await pag.$('.logo-doc');
      await nodo.screenshot({ path: path.join(SALIDA, `hoja-${tipo}-${ancho}.png`) });
      console.log(`${tipo}-${ancho}`, JSON.stringify(v));
      if (v.desborda > 0 || v.fuera || v.alto < 44 || v.hoja[0] < 200 || v.logoGuardable[0] / v.logoGuardable[1] < 2) mal++;
    }
    await pag.close();
  }
} finally { await nav.close(); srv.close(); }
console.log(`problemas: ${mal}`);
process.exit(mal ? 1 : 0);
