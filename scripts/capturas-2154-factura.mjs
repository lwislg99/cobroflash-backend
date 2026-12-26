// scripts/capturas-2154-factura.mjs — SCRUM-2154 ⑤ · la ficha de la factura, antes y después, en sus estados
//
// Panel REAL con datos inventados y sin red: el servidor de aquí no manda nada a nadie y no se pulsa ningún botón.
//   node scripts/capturas-2154-factura.mjs <carpeta de salida> [carpeta public a servir]
// La segunda sirve para el «antes»: el `public/` de otra versión. Imprime, por estado y ancho, los botones que se ven,
// el ancho de la ficha y dónde empieza Conceptos. Falla con desborde o error de página.
// Los controles de menos de 44 px se listan en `bajos`; la marca de agua DEMO (girada, no se pulsa) no cuenta como desborde.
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
const BASE = {
  id: 1, number: 'F260001', type: 'F1', status: 'pending', currency: 'EUR', total: 350.9, createdAt: '2026-12-10T10:00:00Z', dueDate: '2099-01-09T10:00:00Z', payToken: 'tok', payMethods: ['bizum', 'transfer'],
  customer: { id: 1, name: 'Cliente de Prueba', phone: '34000000001', email: 'cliente@ejemplo.test', tieneNumeroDeContacto: true }, merchant: { id: 1, name: 'Ejemplo' },
  lines: [{ concept: 'Cuadro eléctrico de 12 módulos con diferencial y protección contra sobretensiones', qty: 1, price: 180, tax: 0.21 }, { concept: 'Mano de obra', qty: 3, price: 30, tax: 0.21 }, { concept: 'Desplazamiento', qty: 1, price: 20, tax: 0.21 }],
  quotes: [], tags: [], asignados: [], rectifiedBy: [],
};
const LARGO = 'Comunidad de Propietarios de la Avenida de la Constitución número ciento veintitrés';
const CASOS = {
  pendiente: BASE,
  'sin-telefono': { ...BASE, customer: { ...BASE.customer, phone: null, tieneNumeroDeContacto: false } },
  cobrada: { ...BASE, status: 'paid', chargeId: 9, paidAt: '2026-12-20T09:00:00Z', paidVia: 'bizum', waDelivery: { status: 'read' }, vfHash: 'x', tags: ['urgente', 'reforma'] },
  // SCRUM-2154c · la etiqueta de WhatsApp más ancha: con fecha, junto a un importe grande.
  entregada: { ...BASE, total: 9999.99, waDelivery: { status: 'delivered', at: '2026-12-20T09:00:00Z' } },
  'no-entregada': { ...BASE, status: 'expired', total: 9999.99, waDelivery: { status: 'failed', at: '2026-12-20T09:00:00Z' } },
  anulada: { ...BASE, status: 'annulled' },
  rectificativa: { ...BASE, type: 'R1', number: 'R260001', status: 'paid', total: -350.9, rectifies: { number: 'F260001' }, vfHash: 'x' },
  larga: { ...BASE, status: 'expired', demo: true, total: 9999.99, docFooterText: 'Garantía de dos años en los materiales.\nVisita incluida.', customer: { ...BASE.customer, name: LARGO, email: 'administracion.comunidad.constitucion123@ejemplo-muy-largo.test' }, envioDocumento: { email: 'no_enviado', whatsapp: 'no_enviado' },
    reminder7SentAt: '2026-12-17T09:00:00Z' },
};
let factura = BASE;
const srv = http.createServer((req, res) => {
  const json = (o) => { res.writeHead(200, { 'content-type': 'application/json' }); res.end(JSON.stringify(o)); };
  const u = req.url.split('?')[0];
  if (u === '/admin/me') return json(ME);
  if (u === '/admin/merchant') return json({ id: 1, name: 'Ejemplo', defaultCurrency: 'EUR' });
  if (u === '/admin/invoices/1') return json(factura);
  if (u.startsWith('/admin/')) return json({ items: [], rows: [], data: [], members: [{ id: null, name: 'Ejemplo', role: 'admin' }] });
  const f = path.join(PUBLICO, u.replace(/^\//, ''));
  if (!fs.existsSync(f) || !fs.statSync(f).isFile()) { res.writeHead(404); return res.end('no'); }
  const ext = path.extname(f);
  const tipo = TIPOS_DE_FUENTE[ext] || { '.css': 'text/css', '.js': 'application/javascript', '.svg': 'image/svg+xml' }[ext] || 'text/html';
  res.writeHead(200, { 'content-type': TIPOS_DE_FUENTE[ext] ? tipo : `${tipo}; charset=utf-8` });
  return res.end(fs.readFileSync(f));
});
const puerto = await levantarServidor(srv, 0);
const nav = await lanzarNavegador(puppeteer, { headless: 'new', args: ['--disable-dev-shm-usage'] });
let mal = 0; let fotos = 0;
try {
  const pag = await nav.newPage();
  await pag.setBypassServiceWorker(true);
  let donde = '';
  pag.on('pageerror', (e) => { mal++; console.log(`${donde} ERROR DE PÁGINA ${e.message || e}`); });
  for (const [nombre, datos] of Object.entries(CASOS)) {
    for (const ancho of nombre === 'pendiente' ? [390, 768, 1280, 1920] : [390, 1280]) {
      donde = `${nombre}-${ancho}`; factura = datos;
      await pag.setViewport(ancho === 390 ? { width: 390, height: 844, isMobile: true, hasTouch: true } : { width: ancho, height: 900 });
      await pag.goto('about:blank');
      await pag.goto(`http://127.0.0.1:${puerto}/dashboard/index.html#invoice-detail/1`, { waitUntil: 'networkidle0' });
      if (!(await pag.waitForSelector('.detail-next', { timeout: 10000 }).then(() => true, () => false))) { mal++; console.log(`${donde} NO PINTÓ`); }
      await esperarFuentes(pag);
      const v = await pag.evaluate(() => {
        const p = document.querySelector('.detail-page'); const vw = document.documentElement.clientWidth;
        const seVe = (e) => e.getBoundingClientRect().width > 0;
        const controles = Array.from(p.querySelectorAll('button,input,select,a')).filter(seVe);
        const conc = p.querySelector('.j1-fac-conceptos');
        return {
          ficha: Math.round(p.getBoundingClientRect().width), alto: Math.round(p.getBoundingClientRect().height),
          conceptosY: conc ? Math.round(conc.getBoundingClientRect().top + window.scrollY) : null,
          botones: controles.filter((e) => e.tagName === 'BUTTON').map((e) => e.innerText.trim()),
          bajos: controles.filter((e) => e.getBoundingClientRect().height < 43.5).map((e) => `${e.innerText.trim() || e.type} ${Math.round(e.getBoundingClientRect().height)}`),
          fuera: Array.from(p.querySelectorAll('*')).filter((e) => seVe(e) && getComputedStyle(e).pointerEvents !== 'none' && e.getBoundingClientRect().right > vw + 1).length,
          // SCRUM-2154c · lo que asoma por los lados de su tarjeta, aunque no llegue al borde de la pantalla.
          sobresale: Array.from(p.querySelectorAll('.wa-chip')).filter(seVe).filter((e) => { const c = e.closest('.detail-section').getBoundingClientRect(); const r = e.getBoundingClientRect(); return r.right > c.right - 15 || r.left < c.left + 15; }).map((e) => `${e.innerText.trim()} ${Math.round(e.getBoundingClientRect().left)}-${Math.round(e.getBoundingClientRect().right)}`),
          desborda: document.documentElement.scrollWidth - vw,
        };
      });
      const alto = await pag.evaluate(() => { const m = document.querySelector('.detail-page'); return Math.ceil(m.getBoundingClientRect().bottom + 40); });
      await pag.setViewport({ width: ancho, height: Math.max(844, alto), isMobile: ancho === 390, hasTouch: ancho === 390 });
      await pag.screenshot({ path: path.join(SALIDA, `${donde}.png`) }); fotos++;
      console.log(donde, JSON.stringify(v));
      if (v.desborda > 0 || v.fuera > 0 || v.sobresale.length > 0) mal++;
    }
  }
} finally { await nav.close(); srv.close(); }
console.log(`${fotos} fotos en ${SALIDA} · problemas: ${mal}`);
process.exit(mal ? 1 : 0);
