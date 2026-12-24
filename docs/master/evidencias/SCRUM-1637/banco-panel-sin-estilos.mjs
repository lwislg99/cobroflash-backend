// SCRUM-1637d · BANCO: el armazón del panel (`index.html`) y el recuadro de firma (`signaturePad.js`), ANTES y DESPUÉS
// de sacar sus `style="…"` a clases. Sigue el método del banco del parte (S4, SCRUM-1637c).
//
// Abre yaqu.app con la cuenta QA (merchant 46; si no es la 46, PARA) y sirve TODO `/dashboard/**` desde cada árbol,
// conservando las cabeceras de producción del documento (la política CSP en modo informe).
// 🔴 NO SE GUARDA NI SE FIRMA NADA: todo lo que no es GET se aborta. Los datos que varían se contestan aquí.
// Compara, por estado y ancho: ① la captura entera, píxel a píxel; ② TODOS los estilos calculados de TODOS los
// elementos del <body>; ③ los avisos de la política CSP (`securitypolicyviolation`), por fichero que los causa.
// Uso: node banco-panel-sin-estilos.mjs <salida> <árbol-antes> <árbol-después>   (árbol = carpeta que contiene public/)
import { createRequire } from 'node:module';
import fs from 'node:fs';
import path from 'node:path';

const [OUT, ANTES, DESPUES] = process.argv.slice(2);
if (!DESPUES) { console.error('uso: node banco-panel-sin-estilos.mjs <salida> <antes> <después>'); process.exit(3); }
const { chromium } = createRequire('C:/Users/Admin/AppData/Local/npm-cache/_npx/e41f203b7505f1fb/node_modules/')('playwright-core');
const { PNG } = createRequire(path.resolve('package.json'))('pngjs');
fs.mkdirSync(OUT, { recursive: true });
const cookie = fs.readFileSync('C:/Users/Admin/.yaqu-qa-sesion.txt', 'utf8').trim().replace(/^pf_session=/, '').split(';')[0];
const json = (status, body) => ({ status, contentType: 'application/json', body: JSON.stringify(body) });
const TIPO = { '.html': 'text/html', '.js': 'application/javascript', '.css': 'text/css' };
const ANCHOS = (process.env.ANCHOS || '390,1280').split(',').map(Number);

const HOME = {
  onboarding: { precios: true, firma: true, cobro: true }, sparkline: [0, 1, 0, 2, 1, 0, 1], avgResponseHours: 5,
  weekly: { quotesThisWeek: 3, quotesLastWeek: 2, collectedThisWeek: 0, collectedLastWeek: 0 },
  pendingAmount: 18.15, pendingCount: 6, quotesAwaiting: 120, awaitingAmount: 0, acceptedUninvoicedAmount: 1556.06,
  collectedThisMonth: 420.5, expensesThisMonth: 0, expensesCount: 0, profitThisMonth: 420.5, pendingRequests: 0,
  topCustomers: [], topServices: [], recentActivity: [],
};
const HALLADO = {
  customers: [{ id: 1, name: 'Naki Pérez', phone: '+34012345678', email: 'naki@ejemplo.test' }],
  quotes: [{ id: 2, numeroVisible: 'P-12', customer: { name: 'Naki Pérez' }, total: 9999.99, currency: 'EUR', status: 'accepted' }],
  jobs: Array.from({ length: 9 }, (_, i) => ({ id: 30 + i, titulo: `Reforma del baño Pérez ${i}`, customer: { name: 'Naki Pérez' }, status: 'scheduled' })),
};
const LINEAS = [
  { concepto: 'Revisión de la caldera y purgado de los radiadores de toda la vivienda', cantidad: 2.5, unidad: 'h' },
  { concepto: 'Válvula', cantidad: 12345 },
];
const ALB = { cliente: 'Naki Pérez', fecha: '24/12/2026', lugar: 'Calle Mayor 1, Madrid', datos: [{ rotulo: 'REF', valor: 'OBRA-7' }] };
const buscar = (q) => async (page) => {
  await page.evaluate((v) => { const i = document.getElementById('global-search-input'); i.focus(); i.value = v; i.dispatchEvent(new Event('input', { bubbles: true })); }, q);
  await page.waitForFunction(() => document.getElementById('global-search-dropdown').style.display === 'block', null, { timeout: 8000 });
};
const pad = (opts) => (page) => page.evaluate((o) => { window.openSignaturePad(o); }, opts);

const ESTADOS = [
  { n: 'barra-sin-avisos', insignias: false },
  { n: 'barra-con-insignias', insignias: true },
  { n: 'menu-abierto', insignias: true, haz: (page) => page.evaluate(() => { const h = document.querySelector('.topbar-hamburger'); if (h && h.offsetParent) h.click(); }) },
  { n: 'buscador-con-foco', insignias: true, foco: true, haz: (page) => page.evaluate(() => document.getElementById('global-search-input').focus()) },
  { n: 'buscador-con-resultados', insignias: true, foco: true, busca: HALLADO, haz: buscar('perez') },
  { n: 'buscador-sin-resultados', insignias: true, foco: true, busca: {}, haz: buscar('zzz') },
  { n: 'firma-pista-de-siempre', insignias: true, haz: pad({}) },
  { n: 'firma-sin-pista', insignias: true, haz: pad({ hint: null, title: 'Firma del técnico' }) },
  { n: 'firma-con-lineas', insignias: true, haz: pad({ albaran: { ...ALB, lineas: LINEAS }, firmante: { sugerido: 'Naki' } }) },
  { n: 'firma-por-grupos', insignias: true, haz: pad({ albaran: { ...ALB, lineas: [{ ...LINEAS[0], grupo: 'MANO DE OBRA' }, { ...LINEAS[1], grupo: 'MATERIALES' }] } }) },
  { n: 'firma-sin-lineas', insignias: true, haz: pad({ albaran: { ...ALB, lineas: [] } }) },
];

const browser = await chromium.launch({ args: ['--disable-gpu', '--disable-partial-raster', '--disable-lcd-text', '--num-raster-threads=1'] });
async function lado(etiqueta, arbol, w) {
  const movil = w < 800;
  const ctx = await browser.newContext({ viewport: { width: w, height: movil ? 844 : 800 }, isMobile: movil, hasTouch: movil,
    serviceWorkers: 'block', locale: 'es-ES', timezoneId: 'Europe/Madrid', reducedMotion: 'reduce' });
  await ctx.addCookies([{ name: 'pf_session', value: cookie, domain: 'yaqu.app', path: '/', secure: true, httpOnly: true }]);
  const yo = await (await ctx.request.get('https://yaqu.app/admin/merchant')).json();
  if (Number(yo.id) !== 46) { console.error('PARO: la sesión no es la 46'); process.exit(4); }
  await ctx.addInitScript(() => {
    window.__csp = []; window.__sw = [];
    if (navigator.serviceWorker) navigator.serviceWorker.register = (u) => { window.__sw.push(u); return Promise.resolve({}); };
    document.addEventListener('securitypolicyviolation', (e) => window.__csp.push({ d: e.effectiveDirective, f: String(e.sourceFile || 'documento').split('/').pop().split('?')[0] || 'documento' }));
  });
  const r = { servidas: 0, abortadas: 0, errores: [], estados: {}, sw: [] };
  const cola = [...ESTADOS]; // tres estados a la vez por lado
  const uno = async (e) => {
    const page = await ctx.newPage();
    page.on('pageerror', (x) => r.errores.push(`${e.n}: ${x.message || x}`));
    await page.route('**/*', async (route) => {
      const req = route.request(); const u = new URL(req.url());
      if (u.hostname !== 'yaqu.app') return route.continue();
      if (req.method() !== 'GET') { r.abortadas++; return route.abort(); }
      if (u.pathname === '/admin/metrics/home') return route.fulfill(json(200, e.insignias ? HOME : { ...HOME, quotesAwaiting: 0, pendingCount: 0 }));
      if (u.pathname === '/admin/quote-requests') return route.fulfill(json(200, e.insignias ? [{ id: 1 }, { id: 2 }] : []));
      if (u.pathname === '/admin/search') return route.fulfill(json(200, e.busca || {}));
      if (u.pathname.startsWith('/dashboard/')) {
        const f = path.join(arbol, 'public', u.pathname.endsWith('/') ? u.pathname + 'index.html' : u.pathname);
        const tipo = TIPO[path.extname(f)];
        if (tipo && fs.existsSync(f)) {
          r.servidas++;
          const headers = tipo === 'text/html' ? { ...(await route.fetch()).headers() } : {};
          delete headers['content-length']; delete headers['content-encoding']; delete headers.etag;
          return route.fulfill({ status: 200, headers: { ...headers, 'content-type': `${tipo}; charset=utf-8` }, body: fs.readFileSync(f) });
        }
      }
      return route.continue();
    });
    await page.goto('https://yaqu.app/dashboard/', { waitUntil: 'networkidle' });
    await page.waitForFunction(() => typeof window.renderAppView === 'function');
    // Hoja construida y no `<style>`: así el banco no añade un aviso CSP suyo a la cuenta.
    await page.evaluate(() => { const h = new CSSStyleSheet(); h.replaceSync('*,*::before,*::after{transition:none!important;animation:none!important;caret-color:transparent!important}'); document.adoptedStyleSheets = [...document.adoptedStyleSheets, h]; });
    await page.waitForTimeout(700);
    const alCargar = await page.evaluate(() => window.__csp.splice(0));
    if (e.haz) await e.haz(page);
    if (!e.foco) await page.evaluate(() => { document.activeElement?.blur?.(); });
    await page.waitForTimeout(400);
    const foto = `${w}-${e.n}-${etiqueta}.png`;
    await page.screenshot({ path: path.join(OUT, foto) });
    const d = await page.evaluate(() => {
      const de = (x) => { const c = getComputedStyle(x); const o = {}; for (const p of c) o[p] = c.getPropertyValue(p); return o; };
      return { despues: window.__csp, sw: window.__sw, clases: [...document.querySelectorAll('[class]')].flatMap((x) => [...x.classList]),
        els: [...document.body.querySelectorAll('*')].filter((x) => x.tagName !== 'SCRIPT').map((x) => ({ q: x.tagName.toLowerCase() + (x.id ? '#' + x.id : ''), s: de(x) })) };
    });
    const cuenta = (l) => { const o = {}; for (const v of l) { const k = `${v.d} ${v.f}`; o[k] = (o[k] || 0) + 1; } return o; };
    r.estados[e.n] = { foto, csp: cuenta([...alCargar, ...d.despues]), clases: d.clases, els: d.els };
    r.sw.push(d.sw.join(','));
    await page.close();
  };
  await Promise.all([1, 2, 3].map(async () => { while (cola.length) await uno(cola.shift()); }));
  await ctx.close();
  return r;
}

const pixeles = (a, b) => {
  const [x, y] = [a, b].map((f) => PNG.sync.read(fs.readFileSync(path.join(OUT, f))));
  if (x.width !== y.width || x.height !== y.height) return `tamaño ${x.width}x${x.height} → ${y.width}x${y.height}`;
  let n = 0, max = 0; const c = [1e9, 1e9, 0, 0];
  for (let i = 0; i < x.data.length; i += 4) if (x.data.readUInt32LE(i) !== y.data.readUInt32LE(i)) {
    n++; const px = (i / 4) % x.width, py = Math.floor(i / 4 / x.width);
    c[0] = Math.min(c[0], px); c[1] = Math.min(c[1], py); c[2] = Math.max(c[2], px); c[3] = Math.max(c[3], py);
    for (let k = 0; k < 3; k++) max = Math.max(max, Math.abs(x.data[i + k] - y.data[i + k]));
  }
  return n && `${n} en ${c.join(',')} · salto máx ${max}`;
};
const NUEVAS = ['global-search__caja', 'global-search__lupa', 'firma-pad__titulo', 'firma-pad__pista', 'firma-pad__concepto', 'firma-pad__cantidad', 'firma-pad__sin-lineas'];
const vistas = new Set();
const salida = { cuando: new Date().toISOString(), filas: [], diferencias: [] };
let mal = 0;
try {
  for (const w of ANCHOS) {
    const [a, d] = await Promise.all([lado('antes', ANTES, w), lado('despues', DESPUES, w)]);
    for (const e of ESTADOS) {
      const [x, y] = [a.estados[e.n], d.estados[e.n]];
      y.clases.forEach((c) => vistas.add(c));
      let estilos = 0;
      if (x.els.length !== y.els.length) estilos = `elementos ${x.els.length} → ${y.els.length}`;
      else x.els.forEach((el, i) => { for (const p in el.s) if (el.s[p] !== y.els[i].s[p]) { estilos++; if (salida.diferencias.length < 60) salida.diferencias.push(`${w} ${e.n} ${el.q} ${p}: ${el.s[p]} → ${y.els[i].s[p]}`); } });
      const suma = (o, f) => Object.entries(o.csp).filter(([k]) => !f || k.endsWith(' ' + f)).reduce((n, [, v]) => n + v, 0);
      const DOC = 'documento';
      const fila = { ancho: w, estado: e.n, elementos: x.els.length, pixelesDistintos: pixeles(x.foto, y.foto), estilosDistintos: estilos,
        csp: `${suma(x)} → ${suma(y)}`, cspPad: `${suma(x, 'signaturePad.js')} → ${suma(y, 'signaturePad.js')}`, cspDocumento: `${suma(x, DOC)} → ${suma(y, DOC)}`, porFichero: [x.csp, y.csp] };
      if (fila.pixelesDistintos !== 0 || fila.estilosDistintos !== 0) mal++;
      salida.filas.push(fila);
    }
    salida[w] = { servidas: [a.servidas, d.servidas], abortadas: [a.abortadas, d.abortadas], errores: [...a.errores, ...d.errores], registroSW: [[...new Set(a.sw)], [...new Set(d.sw)]] };
  }
} finally { await browser.close(); fs.writeFileSync(path.join(OUT, 'medida.json'), JSON.stringify(salida, null, 1) + '\n'); }
for (const { porFichero, ...f } of salida.filas) console.log(JSON.stringify(f));
console.log('por fichero (primera fila):', JSON.stringify(salida.filas[0].porFichero));
console.log(JSON.stringify(ANCHOS.map((w) => salida[w])));
console.log('clases nuevas sin ejercitar:', NUEVAS.filter((c) => !vistas.has(c)).join(' ') || 'ninguna');
console.log(salida.diferencias.join('\n'));
console.log(`${salida.filas.length} pasadas · ${mal} con diferencias`);
process.exit(mal ? 1 : 0);
