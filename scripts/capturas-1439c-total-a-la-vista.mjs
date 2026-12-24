// scripts/capturas-1439c-total-a-la-vista.mjs — SCRUM-1439 · ¿se ven base, IVA y total SIN bajar?
//
// Panel REAL con datos inventados y sin red: el presupuesto rápido, «Un precio» con una línea, con cliente existente y
// con cliente nuevo (sale el teléfono). Mide sin desplazar nada si `#qq-totales` queda entero por encima de los botones.
//   node scripts/capturas-1439c-total-a-la-vista.mjs <carpeta de salida> [carpeta public a servir]
// La segunda sirve para el «antes». Sale 1 si la cuenta no se ve a 360 y 390, o si algo se sale o mide menos de 44 px.
import fs from 'node:fs';
import path from 'node:path';
import http from 'node:http';
import { fileURLToPath } from 'node:url';
import puppeteer from 'puppeteer-core';
import { lanzarNavegador } from './_navegador.mjs';
import { levantarServidor } from './_servidor.mjs';
import { TIPOS_DE_FUENTE, esperarFuentes } from './_hojas-del-panel.mjs';

const SALIDA = process.argv[2];
const PUBLICO = process.argv[3] || path.join(path.dirname(fileURLToPath(import.meta.url)), '..', 'public');
if (!SALIDA) { console.error('Falta la carpeta de salida.'); process.exit(2); }
fs.mkdirSync(SALIDA, { recursive: true });

const ME = { id: 1, email: 'demo@yaqu.app', name: 'Ejemplo', plan: 'pro', role: 'admin', onboardingCompleted: true, subscriptionStatus: 'active', voiceEnabled: false, modoEmision: 'fiscal' };
// La última de cada ancho es la ventana baja (o el teclado abierto, que en Android la encoge): se mide y no se exige.
const VENTANAS = [[360, 640, true], [390, 844, true], [390, 664, true], [1280, 900, true], [390, 500, false]];
const CASOS = [['existente', false, 'single'], ['nuevo', true, 'single'], ['nuevo-3-opciones', true, 'tiers']];

const srv = http.createServer((req, res) => {
  const json = (o) => { res.writeHead(200, { 'content-type': 'application/json' }); res.end(JSON.stringify(o)); };
  const u = req.url.split('?')[0];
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
const RELLENAR = new Function('nuevo', 'modo', `
  openQuickQuoteModal({ customerName: 'Cliente de Prueba' });
  var pon = function (el, v) { el.value = v; el.dispatchEvent(new Event('input', { bubbles: true })); };
  if (nuevo) document.getElementById('qq-customer-new').style.display = 'block';
  else document.getElementById('qq-customer-new').style.display = 'none';
  if (modo === 'tiers') { setQqMode('tiers'); document.querySelectorAll('.qq-tier-price').forEach(function (i, n) { pon(i, ['1200', '1850.5', '9999.99'][n]); }); }
  else { pon(document.querySelector('.qq-concept'), 'Reforma de baño'); pon(document.querySelector('.qq-price'), '9999.99'); }
  document.querySelectorAll('.qq-dropdown').forEach(function (d) { d.style.display = 'none'; });
  document.activeElement && document.activeElement.blur();
  document.querySelector('.qq-modal').scrollTop = 0;
`);
const MEDIR = new Function(`
  var vw = document.documentElement.clientWidth, vh = window.innerHeight, m = document.querySelector('.qq-modal');
  var caja = function (s) { var e = m.querySelector(s); return e && e.offsetParent ? e.getBoundingClientRect() : null; };
  var tel = caja('#qq-customer-phone'), enviar = caja('#qq-send'), tot = caja('#qq-totales'), elPie = m.querySelector('#qq-alert').parentElement, pie = elPie.getBoundingClientRect();
  // «Se ve» es que en el centro de cada cifra esté la cifra, y no los botones encima.
  var seVe = ['#qq-total-base', '#qq-total-iva', '#qq-total-amount'].map(function (s) { var r = caja(s); if (!r) return false;
    if (r.top < 0 || r.bottom > vh) return false; var e = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2); return !!e && e.id === s.slice(1); });
  var bajos = vw < 640 ? Array.from(elPie.querySelectorAll('button')).concat(Array.from(m.querySelectorAll('.qq-mode-btn, .field input, .field select'))).filter(function (e) { var r = e.getBoundingClientRect(); return e.offsetParent && r.height < 43.5; }).map(function (e) { return e.id || e.className; }) : [];
  return { telefono: !!tel, cuenta: tot ? [Math.round(tot.top), Math.round(tot.bottom)] : null, texto: tot ? m.querySelector('#qq-totales').innerText.replace(/\\s+/g, ' ') : '', pieDesde: Math.round(pie.top), hoja: m.clientHeight, contenido: m.scrollHeight, huecoCampos: Math.round(pie.top - m.querySelector('.qq-modal-body').getBoundingClientRect().top),
    seVe: seVe, enviarEntero: !!enviar && enviar.bottom <= vh, bajos: bajos, fuera: Array.from(m.querySelectorAll('*')).filter(function (e) { var r = e.getBoundingClientRect(); return r.width > 0 && r.right > vw + 1; }).length };
`);
const puerto = await levantarServidor(srv, 0);
const nav = await lanzarNavegador(puppeteer, { headless: 'new', args: ['--disable-dev-shm-usage'] });
let mal = 0;
try {
  for (const [ancho, alto, seExige] of VENTANAS) {
    for (const [nombre, nuevo, modo] of CASOS) {
      const pag = await nav.newPage();
      const id = `${nombre}-${ancho}x${alto}`;
      pag.on('pageerror', (e) => { mal++; console.log(`${id} ERROR DE PÁGINA ${e.message || e}`); });
      await pag.setBypassServiceWorker(true);
      await pag.setViewport(ancho < 640 ? { width: ancho, height: alto, isMobile: true, hasTouch: true } : { width: ancho, height: alto });
      await pag.goto(`http://127.0.0.1:${puerto}/dashboard/index.html#home`, { waitUntil: 'networkidle0' });
      await esperarFuentes(pag);
      await pag.evaluate(RELLENAR, nuevo, modo);
      await new Promise((r) => setTimeout(r, 300));
      const m = await pag.evaluate(MEDIR);
      if (m.telefono !== nuevo) { mal++; console.log(`${id} CIEGO: el teléfono ${m.telefono ? 'sale' : 'no sale'}`); }
      if (modo === 'single' && !m.cuenta) { mal++; console.log(`${id} CIEGO: no veo la cuenta`); }
      if (seExige && modo === 'single' && m.seVe.includes(false)) mal++;
      mal += m.bajos.length + m.fuera + (m.enviarEntero ? 0 : 1);
      await pag.screenshot({ path: path.join(SALIDA, `${id}.png`) });
      console.log(id, JSON.stringify(m));
      await pag.close();
    }
  }
} finally { await nav.close(); srv.close(); }
console.log(`${VENTANAS.length * CASOS.length} pantallas en ${SALIDA} · problemas: ${mal}`);
process.exit(mal ? 1 : 0);
