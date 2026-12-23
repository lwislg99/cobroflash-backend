// scripts/capturas-2155-fichas.mjs — SCRUM-2155 · fotos de las fichas de factura y presupuesto
//
// Panel REAL con datos inventados y sin red, a 390 y 1280, en los ocho estados de la aceptación y los del trozo ②.
//   node scripts/capturas-2155-fichas.mjs <carpeta de salida> [carpeta public a servir]
// La segunda sirve para el «antes»: el `public/` de otra versión. No juzga nada: saca fotos y escribe
// por estado lo que se ve arriba y si algo de la cabecera queda fuera de la ventana.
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

const ME = {
  id: 1, email: 'demo@yaqu.app', name: 'Ejemplo', plan: 'pro', role: 'admin', onboardingCompleted: true,
  subscriptionStatus: 'active', voiceEnabled: false, modoEmision: 'fiscal',
};
const LINEAS = [{ concept: 'Cuadro eléctrico de 12 módulos', qty: 1, price: 180, tax: 0.21 }, { concept: 'Mano de obra', qty: 3, price: 30, tax: 0.21 }];
const cliente = (extra = {}) => ({ id: 1, name: 'Cliente de Prueba', phone: '34000000001', email: 'cliente@ejemplo.test', tieneNumeroDeContacto: true, ...extra });
const factura = (extra) => ({
  id: 1, number: 'F260001', type: 'F1', status: 'pending', currency: 'EUR', total: 326.7, createdAt: '2026-12-10T10:00:00Z',
  dueDate: '2099-01-09T10:00:00Z', customer: cliente(), merchant: { id: 1, name: 'Ejemplo' }, lines: LINEAS, quotes: [], tags: [], asignados: [], rectifiedBy: [], ...extra,
});
const PLAN = [0, 1].map((index) => ({ index, label: index ? '50% al finalizar' : '50% al aceptar', percent: 50, amount: 163.35, currency: 'EUR' }));
const presupuesto = (extra) => ({
  id: 1, number: 12, quoteNumber: 12, revision: 0, numeroConRevision: '12', revisiones: [], vigenteId: 1, status: 'accepted', total: '326.70', currency: 'EUR',
  payToken: 'tok', lines: LINEAS, createdAt: '2026-12-08T10:00:00Z', updatedAt: '2026-12-08T10:00:00Z', customer: cliente(), merchant: { id: 1, name: 'Ejemplo', defaultCurrency: 'EUR' },
  charge: null, invoices: [], billingPlan: PLAN, nextStage: PLAN[0], hasCustomPlan: false, asignados: [], waDelivery: null, tags: null, internalNotes: null, signatureUrl: null,
  firmaConTrazo: false, albaranOrigen: { elegible: false }, decision: { acceptedAt: '2026-12-09T10:00:00Z', decisionChannel: 'backoffice', paymentTerms: 'FIFTY_FIFTY' }, ...extra,
});
const sinDecidir = { acceptedAt: null, rejectedAt: null, paymentTerms: 'FIFTY_FIFTY' };
const correo = (status) => ({ status, at: '2026-12-21T09:00:00Z' });
const COBRADA = { id: 9, number: 'F260001', status: 'paid', total: '163.35', currency: 'EUR', createdAt: '2026-12-10T10:00:00Z' };
const SIN_TRAMOS = { decision: { acceptedAt: '2026-12-09T10:00:00Z', decisionChannel: 'backoffice', paymentTerms: 'MANUAL' }, billingPlan: [], nextStage: null };
// El cuarto elemento (trozo ③) es el rótulo que se pulsa antes de la foto.
const CASOS = [
  ['hoja-facturar-entera', 'quotes-detail', presupuesto(SIN_TRAMOS), 'Generar factura'],
  ['hoja-facturar-segunda', 'quotes-detail', presupuesto({ invoices: [COBRADA], nextStage: PLAN[1] }), 'Generar 2ª factura'],
  // SCRUM-2163 · el total guardado dice 2.239,11 € y la factura saldrá por 2.239,10 €.
  ['hoja-facturar-importe-exacto', 'quotes-detail', presupuesto({ ...SIN_TRAMOS, total: '2239.11', lines: [{ concept: 'Reforma del cuadro', qty: 1, price: 1850.5, tax: 0.21 }], importeProximaFactura: 2239.1 }), 'Generar factura'],
  ['presupuesto-a-medias', 'quotes-detail', presupuesto({ invoices: [COBRADA], nextStage: PLAN[1] })],
  ['presupuesto-aceptado', 'quotes-detail', presupuesto()],
  ['presupuesto-borrador', 'quotes-detail', presupuesto({ status: 'draft', decision: sinDecidir })],
  ['presupuesto-rechazado', 'quotes-detail', presupuesto({ status: 'rejected', decision: { ...sinDecidir, rejectedAt: '2026-12-09T10:00:00Z', decisionChannel: 'whatsapp', rejectionReason: 'Lo dejo para después del verano' } })],
  ['presupuesto-caducado', 'quotes-detail', presupuesto({ status: 'expired', decision: sinDecidir })],
  ['presupuesto-pendiente-de-aprobar', 'quotes-detail', presupuesto({ status: 'pending_approval', decision: sinDecidir })],
  ['presupuesto-borrador-sin-telefono', 'quotes-detail', presupuesto({ status: 'draft', decision: sinDecidir, customer: cliente({ phone: null, tieneNumeroDeContacto: false }) })],
  // SCRUM-2155t · qué fue del correo.
  ['correo-enviado', 'quotes-detail', presupuesto({ status: 'sent', decision: sinDecidir, correoEnviado: true, ultimoCorreo: correo('aceptado_sin_confirmacion') })],
  ['correo-entregado-y-whatsapp', 'quotes-detail', presupuesto({ status: 'sent', decision: sinDecidir, correoEnviado: true, ultimoCorreo: correo('entregado'), waDelivery: { status: 'delivered', at: '2026-12-22T10:00:00Z' } })],
  ['correo-rebotado', 'quotes-detail', presupuesto({ status: 'sent', decision: sinDecidir, correoEnviado: false, ultimoCorreo: correo('rebotado') })],
  ['correo-rebotado-y-whatsapp', 'quotes-detail', presupuesto({ status: 'sent', decision: sinDecidir, correoEnviado: true, ultimoCorreo: correo('rebotado'), waDelivery: { status: 'delivered', at: '2026-12-22T10:00:00Z' } })],
  ['correo-no-enviado', 'quotes-detail', presupuesto({ status: 'draft', decision: sinDecidir, correoEnviado: false, ultimoCorreo: correo('fallo_envio') })],
  ['correo-no-enviado-tras-rebote', 'quotes-detail', presupuesto({ status: 'sent', decision: sinDecidir, correoEnviado: false, ultimoCorreo: correo('fallo_envio') })],
  ['correo-sin-ninguno', 'quotes-detail', presupuesto({ status: 'sent', decision: sinDecidir, correoEnviado: false, ultimoCorreo: null })],
  ['factura-sin-telefono-ni-correo', 'invoice-detail', factura({ customer: cliente({ phone: null, email: null, tieneNumeroDeContacto: false }) })],
  ['factura-cobrada-sin-enviar', 'invoice-detail', factura({ status: 'paid', paidAt: '2026-12-12T10:00:00Z', paidVia: 'transfer' })],
  ['factura-anulada', 'invoice-detail', factura({ status: 'annulled' })],
  ['factura-pendiente-con-enlace', 'invoice-detail', factura({ chargeId: 5, estadoDelCobro: 'pending' })],
  ['factura-sin-telefono', 'invoice-detail', factura({ customer: cliente({ phone: null, tieneNumeroDeContacto: false }) })],
];
let actual = null;
const srv = http.createServer((req, res) => {
  const json = (o) => { res.writeHead(200, { 'content-type': 'application/json' }); res.end(JSON.stringify(o)); };
  const u = req.url.split('?')[0];
  if (u === '/admin/me') return json(ME);
  if (u === '/admin/merchant') return json({ id: 1, name: 'Ejemplo', defaultCurrency: 'EUR' });
  if (u === '/admin/invoices/1' || u === '/admin/quotes/1') return json(actual);
  if (u.startsWith('/admin/')) return json({ items: [], rows: [], data: [] });
  const f = path.join(PUBLICO, u.replace(/^\//, ''));
  if (!fs.existsSync(f) || !fs.statSync(f).isFile()) { res.writeHead(404); return res.end('no'); }
  const ext = path.extname(f);
  const tipo = TIPOS_DE_FUENTE[ext] || { '.css': 'text/css', '.js': 'application/javascript', '.svg': 'image/svg+xml' }[ext] || 'text/html';
  res.writeHead(200, { 'content-type': TIPOS_DE_FUENTE[ext] ? tipo : `${tipo}; charset=utf-8` });
  return res.end(fs.readFileSync(f));
});
const MIRAR = new Function(`
  var t = function (s) { return Array.from(document.querySelectorAll(s)).map(function (e) { return e.innerText.replace(/\\s+/g, ' ').trim(); }).filter(Boolean).join(' / '); };
  var vw = document.documentElement.clientWidth;
  var fuera = Array.from(document.querySelectorAll('.detail-page button')).filter(function (b) { var r = b.getBoundingClientRect(); return r.width > 0 && (r.right > vw + 1 || r.left < -1); }).map(function (b) { return b.innerText.trim() + ' hasta ' + Math.round(b.getBoundingClientRect().right); });
  return { arriba: t('.detail-summary .detail-total-label') + ' ' + t('.detail-total-amount'), situacion: t('.detail-situacion'), siguiente: t('.detail-next button'), fuera: fuera, ancho: vw, scroll: document.documentElement.scrollWidth - vw };
`);
const puerto = await levantarServidor(srv, 0);
const nav = await lanzarNavegador(puppeteer, { headless: 'new', args: ['--disable-dev-shm-usage'] });
let mal = 0;
try {
  for (const [nombre, vista, datos, pulsar] of CASOS) {
    for (const ancho of [390, 1280]) {
      actual = datos;
      const pag = await nav.newPage();
      pag.on('pageerror', (e) => { mal++; console.log(`${nombre}-${ancho} ERROR DE PÁGINA ${e.message || e}`); });
      await pag.setBypassServiceWorker(true);
      await pag.setViewport(ancho === 390 ? { width: 390, height: 844, isMobile: true, hasTouch: true } : { width: 1280, height: 900 });
      await pag.goto(`http://127.0.0.1:${puerto}/dashboard/index.html#${vista}/1`, { waitUntil: 'networkidle0' });
      const ok = await pag.waitForSelector('.detail-summary', { timeout: 10000 }).then(() => true, () => false);
      await esperarFuentes(pag);
      if (!ok) { mal++; console.log(`${nombre}-${ancho} NO PINTÓ`); }
      if (pulsar) {
        const hay = await pag.evaluate((t) => { const b = Array.from(document.querySelectorAll('.detail-next button')).find((x) => x.innerText.trim() === t); if (b) b.click(); return !!b; }, pulsar);
        await new Promise((r) => setTimeout(r, 400));
        if (!hay || !(await pag.$('.modal-overlay'))) { mal++; console.log(`${nombre}-${ancho} NO ABRE LA HOJA`); }
      }
      await pag.screenshot({ path: path.join(SALIDA, `${nombre}-${ancho}.png`), fullPage: !pulsar });
      console.log(`${nombre}-${ancho}`, JSON.stringify(await pag.evaluate(MIRAR)));
      await pag.close();
    }
  }
} finally { await nav.close(); srv.close(); }
console.log(`${CASOS.length * 2} fotos en ${SALIDA} · problemas: ${mal}`);
process.exit(mal ? 1 : 0);
