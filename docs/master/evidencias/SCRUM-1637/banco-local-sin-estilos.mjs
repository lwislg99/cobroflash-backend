// SCRUM-1637j · BANCO LOCAL: los esqueletos de carga (`api.js`), Proveedores y Facturas recibidas, ANTES y DESPUÉS de
// sacar sus `style="…"` a clases. Compara lo mismo que `banco-panel-sin-estilos.mjs`: ① la captura entera, píxel a píxel;
// ② todos los estilos calculados de todos los elementos del <body>; ③ los avisos de la política CSP, por fichero.
//
// Sin yaqu.app, sin sesión y sin red: el panel lo sirve este proceso y lo que pide `fetch` se contesta aquí con datos
// inventados. En los estados `cargando-*` la lista no contesta nunca: el esqueleto se queda quieto para la foto. La política
// es la de `src/core/http/csp.ts` (compilada), en modo informe.
// Un estado que no enseña lo que dice medir es CIEGO (salida 2), no «0 diferencias».
//   npm run build && node docs/master/evidencias/SCRUM-1637/banco-local-sin-estilos.mjs <salida> <árbol-antes> <árbol-después>
//   (árbol = carpeta que contiene public/) · ESTADOS=cargando filtra por el principio del nombre · ANCHOS=390,768,1280
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import puppeteer from 'puppeteer-core';
import { PNG } from 'pngjs';
import { lanzarNavegador } from '../../../../scripts/_navegador.mjs';
import { levantarServidor } from '../../../../scripts/_servidor.mjs';
import { CABECERA_CSP_INFORME, POLITICA_CSP } from '../../../../dist/core/http/csp.js';

const [OUT, ANTES, DESPUES] = process.argv.slice(2);
if (!DESPUES) { console.error('uso: node banco-local-sin-estilos.mjs <salida> <antes> <después>'); process.exit(3); }
fs.mkdirSync(OUT, { recursive: true });
const ANCHOS = (process.env.ANCHOS || '390,768,1280').split(',').map(Number);
const TIPO = { '.html': 'text/html; charset=utf-8', '.js': 'application/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.svg': 'image/svg+xml', '.woff2': 'font/woff2', '.png': 'image/png' };

const LARGO = 'Suministros eléctricos y climatización de la Constitución de Villanueva, sociedad limitada';
const PROVEEDORES = [
  { id: 1, name: 'Gestoría Sol', phone: '600111222', email: 'sol@ejemplo.test', taxId: 'B12345674', isActive: true },
  { id: 23456, name: LARGO, phone: null, email: 'administracion.proveedores.villanueva@ejemplo-muy-largo.test', isActive: false },
];
const FACTURA = { fechaApunte: '2026-12-01', nombreProveedor: LARGO, nifProveedor: 'B12345674', base: 9999.99, cuota: 2100, total: 12099.99, moneda: 'EUR' };
const LIBRO = { filas: [FACTURA, { ...FACTURA, nombreProveedor: null, nifProveedor: null, base: 1 }], miradas: 2, avisos: ['Formato provisional.'] };
// `api`: qué contesta cada ruta (además de /admin/me y /admin/merchant). Lo que no está aquí no contesta nunca.
const ESTADOS = [
  // La FILA cuenta: a 390, en las tablas que se apilan (Clientes, Proveedores…), el hueco gris mide 0 de ancho, antes y después.
  ...['customers', 'quotes-list', 'invoices', 'jobs', 'expenses', 'products', 'providers', 'quote-requests', 'partes-oficina', 'team']
    .map((vista) => ({ n: `cargando-${vista}`, vista, ve: '#view-container :is(.skeleton-row, .skeleton)' })),
  // La ficha de un operario y el parte de la oficina llaman a la misma pieza con otra cantidad: aquí, de 1 a 4 y sueltas.
  { n: 'cargando-tarjetas-sueltas', vista: 'plans', ve: '#view-container .skeleton', haz: () => {
    const c = document.getElementById('view-container'); c.innerHTML = '';
    for (const n of [1, 2, 4]) { const d = document.createElement('div'); c.appendChild(d); window.uiSkeletonCards(d, n); }
  } },
  { n: 'proveedores-con-datos', vista: 'providers', api: { '/admin/providers': { ok: true, items: PROVEEDORES } }, ve: '#view-container .cell-actions .btn-danger' },
  { n: 'proveedores-vacio', vista: 'providers', api: { '/admin/providers': { ok: true, items: [] } }, ve: '#view-container .empty-state' },
  { n: 'proveedores-error', vista: 'providers', api: { '/admin/providers': { ok: true, items: PROVEEDORES } }, ve: '#view-container .alert.error',
    haz: () => { document.getElementById('pf-create-provider').click(); } },
  { n: 'proveedores-editar', vista: 'providers', api: { '/admin/providers': { ok: true, items: PROVEEDORES } }, ve: '#pf-prov-edit-save',
    haz: () => { [...document.querySelectorAll('#view-container .cell-actions button')].find((b) => b.textContent === 'Editar').click(); } },
  { n: 'recibidas-con-datos', vista: 'facturas-recibidas', api: { '/admin/libros/recibidas.json': LIBRO }, ve: '#view-container tr[data-fila]' },
  { n: 'recibidas-vacio', vista: 'facturas-recibidas', api: { '/admin/libros/recibidas.json': { filas: [], miradas: 0, avisos: [] } }, ve: '.fr-empty' },
  { n: 'recibidas-error', vista: 'facturas-recibidas', api: { '/admin/libros/recibidas.json': {} }, ve: '.fr-alert' },
].filter((e) => e.n.startsWith(process.env.ESTADOS || ''));
const SIEMPRE = {
  '/admin/me': { id: 1, email: 'demo@ejemplo.test', name: 'Ejemplo', plan: 'pro', role: 'admin', userRole: 'admin', onboardingCompleted: true, subscriptionStatus: 'active', voiceEnabled: false, modoEmision: 'fiscal' },
  '/admin/merchant': { id: 1, name: 'Ejemplo', defaultCurrency: 'EUR', onboardingCompleted: true },
};

const navegador = await lanzarNavegador(puppeteer, { headless: 'new', args: ['--disable-gpu', '--disable-lcd-text', '--disable-partial-raster'] });
const pausa = (ms) => new Promise((r) => setTimeout(r, ms));

async function lado(etiqueta, arbol, w) {
  const srv = http.createServer((req, res) => {
    const u = req.url.split('?')[0];
    const f = path.join(arbol, 'public', u.endsWith('/') ? `${u}index.html` : u);
    if (!fs.existsSync(f) || !fs.statSync(f).isFile()) { res.writeHead(404); return res.end(); }
    const cab = { 'content-type': TIPO[path.extname(f)] || 'application/octet-stream' };
    if (f.endsWith('.html')) cab[CABECERA_CSP_INFORME] = POLITICA_CSP;
    res.writeHead(200, cab);
    return res.end(fs.readFileSync(f));
  });
  const puerto = await levantarServidor(srv, 0);
  const r = {};
  for (const e of ESTADOS) {
    const page = await navegador.newPage();
    const errores = [];
    page.on('pageerror', (x) => errores.push(String(x.message || x)));
    await page.setBypassServiceWorker(true);
    await page.emulateMediaFeatures([{ name: 'prefers-reduced-motion', value: 'reduce' }]);
    await page.setViewport({ width: w, height: w < 800 ? 844 : 900, isMobile: w < 800, hasTouch: w < 800 });
    await page.evaluateOnNewDocument((api) => {
      window.__csp = [];
      document.addEventListener('securitypolicyviolation', (x) => window.__csp.push(`${x.effectiveDirective} ${String(x.sourceFile || 'documento').split('/').pop().split('?')[0] || 'documento'}`));
      const real = window.fetch.bind(window);
      window.fetch = (u, o) => {
        const ruta = new URL(typeof u === 'string' ? u : u.url, location.href).pathname;
        if (ruta in api) return Promise.resolve(new Response(JSON.stringify(api[ruta]), { status: 200, headers: { 'content-type': 'application/json' } }));
        return /^\/(admin|api|auth)\//.test(ruta) ? new Promise(() => {}) : real(u, o);
      };
    }, { ...SIEMPRE, ...e.api });
    await page.goto(`http://127.0.0.1:${puerto}/dashboard/`, { waitUntil: 'load' });
    await page.waitForFunction(() => typeof window.renderAppView === 'function' && window.appUserRole === 'admin', { timeout: 15000 });
    // Hoja construida y no `<style>`: así el banco no añade un aviso CSP suyo a la cuenta.
    await page.evaluate(() => { const h = new CSSStyleSheet(); h.replaceSync('*,*::before,*::after{transition:none!important;animation:none!important;caret-color:transparent!important}'); document.adoptedStyleSheets = [...document.adoptedStyleSheets, h]; });
    await page.evaluate((v) => { window.__csp.length = 0; window.renderAppView(v); }, e.vista);
    await pausa(300);
    if (e.haz) await page.evaluate(e.haz);
    // ALGUNO a la vista, no el primero: en una tabla puede caer en una columna escondida.
    const visto = await page.waitForFunction((q) => [...document.querySelectorAll(q)].some((x) => x.checkVisibility({ visibilityProperty: true }) && x.getBoundingClientRect().width > 0), { timeout: 8000 }, e.ve).then(() => true, () => false);
    await page.evaluate(async () => { document.activeElement?.blur?.(); await document.fonts.ready; });
    await pausa(250);
    const foto = path.join(OUT, `${w}-${e.n}-${etiqueta}.png`);
    await page.screenshot({ path: foto, fullPage: true });
    r[e.n] = { visto, foto, errores, ...(await page.evaluate(() => ({
      csp: window.__csp, clases: [...new Set([...document.querySelectorAll('[class]')].flatMap((x) => [...x.classList]))],
      enLinea: document.querySelectorAll('#view-container [style], .modal-overlay [style]').length, esqueletos: document.querySelectorAll('.skeleton').length,
      els: [...document.body.querySelectorAll('*')].filter((x) => x.tagName !== 'SCRIPT').map((x) => { const c = getComputedStyle(x); const s = {}; for (const p of c) s[p] = c.getPropertyValue(p); return { q: x.tagName.toLowerCase() + (x.id ? `#${x.id}` : ''), s }; }),
    }))) };
    await page.close();
  }
  srv.close();
  return r;
}

function pixeles(a, b) {
  const [x, y] = [a, b].map((f) => PNG.sync.read(fs.readFileSync(f)));
  if (x.width !== y.width || x.height !== y.height) return `tamaño ${x.width}x${x.height} → ${y.width}x${y.height}`;
  let n = 0;
  for (let i = 0; i < x.data.length; i += 4) if (x.data.readUInt32LE(i) !== y.data.readUInt32LE(i)) n++;
  return n;
}
const FICHEROS = ['api.js', 'providersView.js', 'facturasRecibidasView.js'];
const salida = { cuando: new Date().toISOString(), filas: [], diferencias: [] };
const clases = new Set();
let mal = 0, ciegos = 0;
try {
  for (const w of ANCHOS) {
    const a = await lado('antes', ANTES, w), d = await lado('despues', DESPUES, w);
    for (const e of ESTADOS) {
      const [x, y] = [a[e.n], d[e.n]];
      y.clases.forEach((c) => clases.add(c));
      let estilos = 0;
      if (x.els.length !== y.els.length) estilos = `elementos ${x.els.length} → ${y.els.length}`;
      else x.els.forEach((el, i) => { for (const p in el.s) if (el.s[p] !== y.els[i].s[p]) { estilos++; if (salida.diferencias.length < 60) salida.diferencias.push(`${w} ${e.n} ${el.q} ${p}: ${el.s[p]} → ${y.els[i].s[p]}`); } });
      const de = (l, f) => l.csp.filter((v) => v.endsWith(` ${f}`)).length;
      const fila = { ancho: w, estado: e.n, elementos: x.els.length, esqueletos: x.esqueletos, pixelesDistintos: pixeles(x.foto, y.foto), estilosDistintos: estilos,
        csp: `${x.csp.length} → ${y.csp.length}`, porFichero: Object.fromEntries(FICHEROS.map((f) => [f, `${de(x, f)} → ${de(y, f)}`]).filter(([, v]) => v !== '0 → 0')) };
      if (!x.visto || !y.visto) { fila.CIEGO = `no se vio «${e.ve}»`; ciegos++; }
      if (x.errores.length || y.errores.length) fila.errores = [x.errores, y.errores];
      if (fila.pixelesDistintos !== 0 || estilos !== 0 || (y.errores.length > x.errores.length)) mal++;
      salida.filas.push(fila);
    }
  }
} finally { await navegador.close(); fs.writeFileSync(path.join(OUT, 'medida.json'), `${JSON.stringify(salida, null, 1)}\n`); }
for (const f of salida.filas) console.log(JSON.stringify(f));
console.log(salida.diferencias.slice(0, 20).join('\n'));
const nuevas = [...new Set([...fs.readFileSync(path.join(DESPUES, 'public/dashboard/css/styles.css'), 'utf8').matchAll(/\.((?:skeleton-(?:linea|tarjeta|w)|prov-|fr-periodo)[\w-]*)/g)].map((m) => m[1]))];
console.log(`clases nuevas ${nuevas.length}, sin ejercitar: ${nuevas.filter((c) => !clases.has(c)).join(' ') || 'ninguna'}`);
console.log(`${salida.filas.length} pasadas · ${mal} con diferencias · ${ciegos} ciegas`);
process.exit(ciegos ? 2 : mal ? 1 : 0);
