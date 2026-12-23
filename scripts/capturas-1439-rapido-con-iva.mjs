// scripts/capturas-1439-rapido-con-iva.mjs — SCRUM-1439 con SCRUM-1433 · fotos del presupuesto rápido y de la página del cliente
//
// Panel REAL con datos inventados y sin red, y la página pública REAL de `dist/` con `prisma` doblado, a 390 y 1280.
//   npm run build && node scripts/capturas-1439-rapido-con-iva.mjs <carpeta de salida>
// No juzga nada: saca fotos y escribe lo que se lee y si algo se sale de lado.
import fs from 'node:fs';
import path from 'node:path';
import http from 'node:http';
import { fileURLToPath } from 'node:url';
import puppeteer from 'puppeteer-core';
import { lanzarNavegador } from './_navegador.mjs';
import { levantarServidor } from './_servidor.mjs';
import { TIPOS_DE_FUENTE, esperarFuentes } from './_hojas-del-panel.mjs';
import { prisma } from '../dist/core/db/prisma.js';
import { quoteDecisionLandingRouter } from '../dist/modules/system/app/routes/quoteDecisionLanding.routes.js';
import { PRESUPUESTO_FIRMA_CSS, PRESUPUESTO_OPCIONES_CSS } from '../dist/modules/system/app/routes/quoteDecisionEstilo.js';
import { calcTotal } from '../dist/core/utils/utils.js';

const PUBLICO = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', 'public');
const SALIDA = process.argv[2];
if (!SALIDA) { console.error('Falta la carpeta de salida.'); process.exit(2); }
fs.mkdirSync(SALIDA, { recursive: true });

const ME = { id: 1, email: 'demo@yaqu.app', name: 'Ejemplo', plan: 'pro', role: 'admin', onboardingCompleted: true, subscriptionStatus: 'active', voiceEnabled: false, modoEmision: 'fiscal' };
const linea = (price, tax) => [{ concept: 'Reforma de baño', qty: 1, price, tax }];
const opciones = (tax) => [['good', 'Básico', 1200], ['better', 'Estándar', 1850.5], ['best', 'Premium', 9999.99]]
  .map(([id, label, price]) => ({ id, label, recommended: id === 'better', lines: linea(price, tax), total: calcTotal(linea(price, tax)) }));
const presupuesto = (tiers, lines) => ({
  id: 9, quoteNumber: 12, currency: 'EUR', total: calcTotal(lines), status: 'sent', createdAt: new Date('2026-12-20T10:00:00Z'), validUntil: null, paymentTerms: 'FULL_UPFRONT',
  customBillingPlan: null, discountGlobalAmount: null, acceptedAt: null, rejectedAt: null, customer: { name: 'Cliente de Prueba' }, lines, tiers,
  merchant: { id: 77, email: 'obra@ejemplo.test', flags: null, name: 'Ejemplo', legalName: null, logoUrl: null, address: null, country: 'ES', brandColor: null, brandAccentColor: null, whatsappPhone: null, timezone: 'Europe/Madrid' },
});
const PAGINAS = {
  'cliente-3-opciones-21': presupuesto(opciones(0.21), opciones(0.21)[1].lines),
  'cliente-3-opciones-guardado-al-0': presupuesto(opciones(0), opciones(0)[1].lines),
  'cliente-un-precio-21': presupuesto(null, linea(33.33, 0.21)),
};
let pagina = null;
prisma.quote.findUnique = async () => pagina;
prisma.quote.count = async () => 0;
const capa = quoteDecisionLandingRouter.stack.find((l) => l.route?.path?.includes?.('/quote/:token'));

const srv = http.createServer((req, res) => {
  const json = (o) => { res.writeHead(200, { 'content-type': 'application/json' }); res.end(JSON.stringify(o)); };
  const u = req.url.split('?')[0];
  if (u === '/cliente') {
    const r = { setHeader() { return r; }, status() { return r; }, send(b) { res.writeHead(200, { 'content-type': 'text/html; charset=utf-8' }); res.end(String(b)); return r; }, redirect() { res.end(); return r; } };
    return capa.route.stack[0].handle({ params: { token: 'abcdef0123456789abcdef0123456789' }, query: {}, headers: {} }, r);
  }
  const hoja = { '/pay/quote/css/firma.css': PRESUPUESTO_FIRMA_CSS, '/pay/quote/css/opciones.css': PRESUPUESTO_OPCIONES_CSS }[u];
  if (hoja) { res.writeHead(200, { 'content-type': 'text/css; charset=utf-8' }); return res.end(hoja); }
  if (u === '/admin/me') return json(ME);
  if (u === '/admin/merchant') return json({ id: 1, name: 'Ejemplo', defaultCurrency: 'EUR' });
  if (u.startsWith('/admin/')) return json({ items: [], rows: [], data: [] });
  const f = path.join(PUBLICO, u.replace(/^\//, ''));
  if (!fs.existsSync(f) || !fs.statSync(f).isFile()) { res.writeHead(404); return res.end('no'); }
  const ext = path.extname(f);
  const tipo = TIPOS_DE_FUENTE[ext] || { '.css': 'text/css', '.js': 'application/javascript', '.svg': 'image/svg+xml' }[ext] || 'text/html';
  res.writeHead(200, { 'content-type': TIPOS_DE_FUENTE[ext] ? tipo : `${tipo}; charset=utf-8` });
  return res.end(fs.readFileSync(f));
});
const MODALES = [
  ['rapido-un-precio-21', 'single', 21], ['rapido-un-precio-10', 'single', 10], ['rapido-3-opciones-21', 'tiers', 21],
];
const RELLENAR = new Function('modo', 'iva', `
  openQuickQuoteModal({ customerName: 'Cliente de Prueba' });
  var pon = function (el, v, ev) { el.value = v; el.dispatchEvent(new Event(ev || 'input', { bubbles: true })); };
  if (modo === 'single') { pon(document.querySelector('.qq-concept'), 'Reforma de baño'); pon(document.querySelector('.qq-price'), '33.33'); }
  else {
    setQqMode('tiers');
    pon(document.getElementById('qq-tier-concept'), 'Reforma de baño');
    var p = ['1200', '1850.5', '9999.99'];
    document.querySelectorAll('.qq-tier-price').forEach(function (i, n) { pon(i, p[n]); });
  }
  pon(document.getElementById('qq-iva'), String(iva), 'change');
  document.querySelectorAll('.qq-dropdown').forEach(function (d) { d.style.display = 'none'; });
`);
const LEER = new Function(`
  var m = document.querySelector('.qq-modal') || document.body, vw = document.documentElement.clientWidth;
  var fuera = Array.from(m.querySelectorAll('*')).filter(function (e) { var r = e.getBoundingClientRect(); return r.width > 0 && r.right > vw + 1; }).length;
  var t = function (s) { return Array.from(m.querySelectorAll(s)).filter(function (e) { return e.offsetParent; }).map(function (e) { return e.innerText.replace(/\\s+/g, ' ').trim(); }); };
  return { cuentas: t('.qq-totales, .qq-tier-cuenta, .totals-row, .tier-total'), ivaAlto: (function (s) { return s ? Math.round(s.getBoundingClientRect().height) : null; })(document.getElementById('qq-iva')), fuera: fuera };
`);
const puerto = await levantarServidor(srv, 0);
const nav = await lanzarNavegador(puppeteer, { headless: 'new', args: ['--disable-dev-shm-usage'] });
let mal = 0;
const foto = async (nombre, ancho, url, antes) => {
  const pag = await nav.newPage();
  pag.on('pageerror', (e) => { mal++; console.log(`${nombre}-${ancho} ERROR DE PÁGINA ${e.message || e}`); });
  await pag.setBypassServiceWorker(true);
  await pag.setViewport(ancho === 390 ? { width: 390, height: 844, isMobile: true, hasTouch: true } : { width: 1280, height: 900 });
  await pag.goto(`http://127.0.0.1:${puerto}${url}`, { waitUntil: 'networkidle0' });
  await esperarFuentes(pag);
  if (antes) { await antes(pag); await new Promise((r) => setTimeout(r, 400)); }
  const caja = antes ? await pag.$('.qq-modal') : null;
  if (antes && !caja) { mal++; console.log(`${nombre}-${ancho} NO ABRE EL MODAL`); }
  // El modal lleva su propio desplazamiento: se le quita el tope para que la foto lo enseñe entero.
  if (caja) {
    await pag.screenshot({ path: path.join(SALIDA, `${nombre}-${ancho}-al-abrir.png`) });
    await pag.addStyleTag({ content: '.qq-modal, .qq-modal .qq-modal-body { max-height: none !important; overflow: visible !important; } .modal-overlay { position: absolute !important; align-items: flex-start !important; }' });
    await caja.screenshot({ path: path.join(SALIDA, `${nombre}-${ancho}.png`) });
  } else await pag.screenshot({ path: path.join(SALIDA, `${nombre}-${ancho}.png`), fullPage: true });
  console.log(`${nombre}-${ancho}`, JSON.stringify(await pag.evaluate(LEER)));
  await pag.close();
};
try {
  for (const ancho of [390, 1280]) {
    for (const [nombre, modo, iva] of MODALES) await foto(nombre, ancho, '/dashboard/index.html#home', (pag) => pag.evaluate(RELLENAR, modo, iva));
    for (const [nombre, q] of Object.entries(PAGINAS)) { pagina = q; await foto(nombre, ancho, '/cliente'); }
  }
} finally { await nav.close(); srv.close(); }
console.log(`${(MODALES.length + Object.keys(PAGINAS).length) * 2} pantallas en ${SALIDA} · problemas: ${mal}`);
process.exit(mal ? 1 : 0);
