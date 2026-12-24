// scripts/capturas-2166-factura.mjs — SCRUM-2166 · la ficha de la factura, justo después de pulsar un envío
//
// Panel REAL con datos inventados y sin red: el servidor de aquí contesta «enviado» y no manda nada a nadie.
//   node scripts/capturas-2166-factura.mjs <carpeta de salida> [carpeta public a servir]
// La segunda sirve para el «antes»: el `public/` de otra versión. Escribe cuántos envíos salieron con el primer toque.
import fs from 'node:fs';
import path from 'node:path';
import http from 'node:http';
import { fileURLToPath } from 'node:url';
import puppeteer from 'puppeteer-core';
import { lanzarNavegador } from './_navegador.mjs';
import { levantarServidor } from './_servidor.mjs';
import { TIPOS_DE_FUENTE, esperarFuentes } from './_hojas-del-panel.mjs';

const RAIZ = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const SALIDA = process.argv[2];
const PUBLICO = process.argv[3] || path.join(RAIZ, 'public');
if (!SALIDA) { console.error('Falta la carpeta de salida.'); process.exit(2); }
fs.mkdirSync(SALIDA, { recursive: true });

const ME = { id: 1, email: 'demo@yaqu.app', name: 'Ejemplo', plan: 'pro', role: 'admin', onboardingCompleted: true, subscriptionStatus: 'active', voiceEnabled: false, modoEmision: 'fiscal' };
const FACTURA = {
  id: 1, number: 'F260001', type: 'F1', status: 'pending', currency: 'EUR', total: 326.7, createdAt: '2026-12-10T10:00:00Z', dueDate: '2099-01-09T10:00:00Z', payToken: 'tok',
  customer: { id: 1, name: 'Cliente de Prueba', phone: '34000000001', email: 'cliente@ejemplo.test', tieneNumeroDeContacto: true }, merchant: { id: 1, name: 'Ejemplo' },
  lines: [{ concept: 'Cuadro eléctrico de 12 módulos', qty: 1, price: 180, tax: 0.21 }, { concept: 'Mano de obra', qty: 3, price: 30, tax: 0.21 }], quotes: [], tags: [], asignados: [], rectifiedBy: [],
};
// nombre · qué contesta el WhatsApp · lo que se pulsa, en orden (los que no estén se saltan: el «antes» no pregunta)
const CASOS = [
  ['whatsapp', true, ['Enviar por WhatsApp']],
  ['recordatorio', true, ['⋯', 'Enviar recordatorio de pago']],
  ['correo-de-respaldo', false, ['Enviar por WhatsApp', 'Enviar', '✉️ Enviar por email']],
];
let sale = true; let envios = [];
const srv = http.createServer((req, res) => {
  const json = (o) => { res.writeHead(200, { 'content-type': 'application/json' }); res.end(JSON.stringify(o)); };
  const u = req.url.split('?')[0];
  if (req.method === 'POST' && u.startsWith('/admin/invoices/1/')) {
    envios.push(u.replace('/admin/invoices/1/', ''));
    return json(/resend-whatsapp$/.test(u) && !sale ? { ok: true, sent: false, message: 'No se ha podido enviar el WhatsApp.' } : { ok: true, sent: true });
  }
  if (u === '/admin/me') return json(ME);
  if (u === '/admin/merchant') return json({ id: 1, name: 'Ejemplo', defaultCurrency: 'EUR' });
  if (u === '/admin/invoices/1') return json(FACTURA);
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
  for (const [nombre, contesta, pulsar] of CASOS) {
    for (const ancho of [390, 1280]) {
      sale = contesta; envios = [];
      const pag = await nav.newPage();
      pag.on('pageerror', (e) => { mal++; console.log(`${nombre}-${ancho} ERROR DE PÁGINA ${e.message || e}`); });
      await pag.setBypassServiceWorker(true);
      await pag.setViewport(ancho === 390 ? { width: 390, height: 844, isMobile: true, hasTouch: true } : { width: 1280, height: 900 });
      await pag.goto(`http://127.0.0.1:${puerto}/dashboard/index.html#invoice-detail/1`, { waitUntil: 'networkidle0' });
      if (!(await pag.waitForSelector('.detail-summary', { timeout: 10000 }).then(() => true, () => false))) { mal++; console.log(`${nombre}-${ancho} NO PINTÓ`); }
      await esperarFuentes(pag);
      const pulsados = [];
      for (const rotulo of pulsar) {
        const hay = await pag.evaluate((t) => { const b = Array.from(document.querySelectorAll('button')).find((x) => x.innerText.trim() === t && x.getBoundingClientRect().width > 0); if (b) b.click(); return !!b; }, rotulo);
        if (hay) pulsados.push(rotulo);
        await new Promise((r) => setTimeout(r, 400));
      }
      const v = await pag.evaluate(() => {
        const c = document.querySelector('[data-confirmar-envio]'); if (c) c.scrollIntoView({ block: 'center' });
        const vw = document.documentElement.clientWidth;
        return { pregunta: c ? c.innerText.replace(/\s+/g, ' ').trim() : null, foco: document.activeElement ? document.activeElement.innerText.trim().slice(0, 20) : '',
          altos: c ? Array.from(c.querySelectorAll('button')).map((b) => Math.round(b.getBoundingClientRect().height)) : [], fuera: c ? c.getBoundingClientRect().right > vw + 1 : false, desborda: document.documentElement.scrollWidth - vw };
      });
      await pag.screenshot({ path: path.join(SALIDA, `${nombre}-${ancho}.png`) });
      console.log(`${nombre}-${ancho}`, JSON.stringify({ pulsados, envios, ...v }));
      if (!pulsados.length || v.fuera || v.desborda > 0) mal++;
      await pag.close();
    }
  }
} finally { await nav.close(); srv.close(); }
console.log(`${CASOS.length * 2} fotos en ${SALIDA} · problemas: ${mal}`);
process.exit(mal ? 1 : 0);
