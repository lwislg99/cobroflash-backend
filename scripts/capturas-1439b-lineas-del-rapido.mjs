// scripts/capturas-1439b-lineas-del-rapido.mjs — SCRUM-1439 · ¿se LEE lo que hay en cantidad y precio?
//
// Panel REAL con datos inventados y sin red: el presupuesto rápido, «Un precio», con una y tres líneas, a 360, 390
// y 1280. Saca fotos y mide cada campo: el ancho del texto contra el hueco que le queda (sin relleno ni flechas).
// El hueco sale de `offsetWidth`: en estos campos `clientWidth` ya viene sin relleno y lo restaría dos veces.
//   node scripts/capturas-1439b-lineas-del-rapido.mjs <carpeta de salida> [carpeta public a servir]
// La segunda sirve para el «antes». Sale 1 si algún valor no cabe, algo mide menos de 44 px en móvil o se sale.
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
const TRES = [['Cuadro eléctrico', 1, '1850.50'], ['Mano de obra', 12, '1850.50'], ['Metro de cable', 100, '1850.50']];
const CASOS = [['una-1', [TRES[0]]], ['una-12', [TRES[1]]], ['una-100', [TRES[2]]], ['tres', TRES]];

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
const RELLENAR = new Function('lineas', `
  openQuickQuoteModal({ customerName: 'Cliente de Prueba' });
  qqState.products = lineas.map(function (l) { return { concept: l[0], qty: l[1], price: l[2] }; });
  renderQqLines();
  document.querySelector('#qq-lines-container').scrollIntoView({ block: 'center' });
`);
const MEDIR = new Function(`
  var vw = document.documentElement.clientWidth, movil = vw < 640, FLECHAS = 16;
  var ctx = document.createElement('canvas').getContext('2d');
  var campos = Array.from(document.querySelectorAll('.qq-line-row .qq-qty, .qq-line-row .qq-price')).map(function (e) {
    var s = getComputedStyle(e); ctx.font = s.fontWeight + ' ' + s.fontSize + ' ' + s.fontFamily;
    return { que: e.className.replace('qq-', ''), valor: e.value, texto: Math.ceil(ctx.measureText(e.value).width),
      hueco: Math.floor(e.offsetWidth - parseFloat(s.borderLeftWidth) * 2 - parseFloat(s.paddingLeft) - parseFloat(s.paddingRight) - FLECHAS), alto: Math.round(e.getBoundingClientRect().height) };
  });
  var m = document.querySelector('.qq-modal');
  var fuera = Array.from(m.querySelectorAll('*')).filter(function (e) { var r = e.getBoundingClientRect(); return r.width > 0 && r.right > vw + 1; }).length;
  var rot = Array.from(document.querySelectorAll('.qq-lines-head span, .qq-line-row label')).filter(function (e) { return e.offsetParent && e.innerText.trim() && e.getBoundingClientRect().width > 2; });
  var altos = Array.from(document.querySelectorAll('.qq-line-row input, .qq-line-row button')).map(function (e) { return Math.round(e.getBoundingClientRect().height); });
  return { noCaben: campos.filter(function (c) { return c.texto > c.hueco; }), campos: campos.length, altoMinimo: Math.min.apply(null, altos), bajos: movil ? altos.filter(function (a) { return a < 44; }).length : 0,
    fuera: fuera, rotulos: rot.map(function (e) { return e.innerText.trim(); }), rotuloPartido: rot.filter(function (e) { return e.getBoundingClientRect().height > 26; }).length };
`);
const puerto = await levantarServidor(srv, 0);
const nav = await lanzarNavegador(puppeteer, { headless: 'new', args: ['--disable-dev-shm-usage'] });
let mal = 0;
try {
  for (const ancho of [360, 390, 1280]) {
    for (const [nombre, lineas] of CASOS) {
      const pag = await nav.newPage();
      pag.on('pageerror', (e) => { mal++; console.log(`${nombre}-${ancho} ERROR DE PÁGINA ${e.message || e}`); });
      await pag.setBypassServiceWorker(true);
      await pag.setViewport(ancho < 640 ? { width: ancho, height: 844, isMobile: true, hasTouch: true } : { width: ancho, height: 900 });
      await pag.goto(`http://127.0.0.1:${puerto}/dashboard/index.html#home`, { waitUntil: 'networkidle0' });
      await esperarFuentes(pag);
      await pag.evaluate(RELLENAR, lineas);
      await new Promise((r) => setTimeout(r, 300));
      const m = await pag.evaluate(MEDIR);
      if (m.campos !== lineas.length * 2) { mal++; console.log(`${nombre}-${ancho} CIEGO: ${m.campos} campos de ${lineas.length * 2}`); }
      mal += m.noCaben.length + m.bajos + m.fuera + m.rotuloPartido;
      await pag.screenshot({ path: path.join(SALIDA, `${nombre}-${ancho}.png`) });
      console.log(`${nombre}-${ancho}`, JSON.stringify(m));
      await pag.close();
    }
  }
} finally { await nav.close(); srv.close(); }
console.log(`${CASOS.length * 3} pantallas en ${SALIDA} · problemas: ${mal}`);
process.exit(mal ? 1 : 0);
