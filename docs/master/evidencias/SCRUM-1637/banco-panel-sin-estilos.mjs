// SCRUM-1637d · BANCO: el armazón del panel (`index.html`) y el recuadro de firma (`signaturePad.js`), ANTES y DESPUÉS
// de sacar sus `style="…"` a clases. Sigue el método del banco del parte (S4, SCRUM-1637c).
//
// Abre yaqu.app con la cuenta QA (merchant 46; si no es la 46, PARA) y sirve TODO `/dashboard/**` desde cada árbol,
// conservando las cabeceras de producción del documento (la política CSP en modo informe).
// 🔴 NO SE GUARDA NI SE FIRMA NADA: todo lo que no es GET se aborta. Los datos que varían se contestan aquí.
// Compara, por estado y ancho: ① la captura entera, píxel a píxel; ② TODOS los estilos calculados de TODOS los
// elementos del <body>; ③ los avisos de la política CSP (`securitypolicyviolation`), por fichero que los causa.
// SCRUM-1637e · los estados `inicio-*`: la portada entera (página completa) con datos inventados que contesta el banco, y
// además los estilos calculados con :hover, :focus y :active forzados. Filtro: ESTADOS=inicio (o firma, buscador…).
// SCRUM-1637g · BLOQUE='#top-grids': ese bloque SÍ cambia. Se comparan los estilos de lo que está fuera de él (de sus contenedores
// se ignora solo lo que arrastra el alto) y una segunda captura con el bloque oculto en los dos lados. Mide cómo quedan sus tarjetas.
// Uso: node banco-panel-sin-estilos.mjs <salida> <árbol-antes> <árbol-después>   (árbol = carpeta que contiene public/)
import { createRequire } from 'node:module';
import fs from 'node:fs';
import path from 'node:path';

const [OUT, ANTES, DESPUES] = process.argv.slice(2);
const FILTRO = process.env.ESTADOS || '';
const BLOQUE = process.env.BLOQUE || '';
const DEL_ALTO = ['height', 'block-size', 'perspective-origin', 'transform-origin'];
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

// ── SCRUM-1637e · Inicio ──────────────────────────────────────────────────────────────────────────────────────────
const AYER = '2026-12-23T10:00:00.000Z';
const VACIO = { onboarding: {}, sparkline: [], avgResponseHours: null, weekly: {}, pendingAmount: 0, pendingCount: 0, quotesAwaiting: 0,
  awaitingAmount: 0, acceptedUninvoicedAmount: 0, collectedThisMonth: 0, expensesThisMonth: 0, expensesCount: 0, profitThisMonth: 0,
  pendingRequests: 0, topCustomers: [], topServices: [], recentActivity: [] };
const LARGO = 'Comunidad de propietarios de la calle de la Constitución número ciento veintitrés de Villanueva';
const act = (id, status, customer = 'Cliente de muestra') => ({ type: 'quote', id, quoteNumber: id, numeroVisible: String(id), status, customer, total: 9999.99, currency: 'EUR', updatedAt: AYER });
const LLENO = { ...HOME, pendingAmount: 9999.99, pendingCount: 12, awaitingAmount: 9999.99, quotesAwaiting: 120, pendingRequests: 3,
  weekly: { quotesThisWeek: 3, quotesLastWeek: 8, collectedThisWeek: 900, collectedLastWeek: 300 },
  expensesThisMonth: 1234.5, expensesCount: 7, profitThisMonth: -814,
  recentActivity: ['accepted', 'rejected', 'sent', 'draft', 'expired', 'pending_approval'].map((s, i) => act(10 + i, s, i % 2 ? LARGO : undefined)),
  topCustomers: [1, 2, 3, 4, 5].map((n) => ({ name: n === 2 ? LARGO : `Cliente ${n}`, invoices: 12 - n, total: 9999.99 / n })),
  topServices: [97, 64, 33, 7, 1].map((count, n) => ({ name: n === 1 ? LARGO : `Servicio ${n}`, count })) };
const MEDIO = { ...LLENO, expensesThisMonth: 50, expensesCount: 1, profitThisMonth: 370.5, weekly: { quotesThisWeek: 2, quotesLastWeek: 2, collectedThisWeek: 5, collectedLastWeek: 0 },
  recentActivity: LLENO.recentActivity.slice(0, 2), topCustomers: LLENO.topCustomers.slice(0, 1), topServices: LLENO.topServices.slice(0, 2) };
const NEGOCIO = { id: 46, name: 'Negocio de muestra', homePrefs: null };
const HECHO = { ...NEGOCIO, logoUrl: 'x', whatsappPhone: '+34012345678', viasDeCobro: { cobroManual: true } };
const EQUIPO = { hasTeam: true, totalCollected: 9999.99, sinAsignar: { label: 'Sin asignar', collected: 120 }, inactive: ['Naki', LARGO],
  members: [['Ana', 'owner', 10, 70, true], ['Naki', 'tecnico', 5, 30], [LARGO, 'tecnico', 4, 10], ['Leo', 'tecnico', 0, 0]]
    .map(([name, role, sent, acceptanceRate, isBest]) => ({ name, role, sent, acceptanceRate, collected: 999.9, isBest: !!isBest })) };
const ESPERAN = () => [['Naki', 'quotes', 10], [LARGO, 'pay', 200], ['', 'otro', 30]].map(([name, context, min]) => ({ name, context, phone: '34012345678', since: new Date(Date.now() - min * 60000).toISOString() }));
const TRIMESTRE = { '/admin/reports/resumen-trimestre': { invoiceCount: 3, expenseCount: 2 }, '/admin/reports/pl': { months: [] } };
const NADA = { '/admin/bot/handoffs': [], '/admin/metrics/team': { hasTeam: false, members: [] }, '/admin/metrics/actividad-equipo': { hasTeam: false, members: [] },
  '/admin/reports/resumen-trimestre': {}, '/admin/reports/pl': { months: [] }, '/admin/jobs': [], '/admin/merchant': NEGOCIO };
const TODO = { ...NADA, ...TRIMESTRE, '/admin/metrics/home': LLENO, '/admin/merchant': HECHO, '/admin/metrics/team': EQUIPO, '/admin/bot/handoffs': ESPERAN };
const CAE = Symbol('sin red'), ESPERA = Symbol('no contesta'), FALLA = Symbol('500');
const ver = (sel) => (page) => page.waitForSelector(sel, { state: 'visible', timeout: 8000 });
const inicio = (n, api, haz, extra = {}) => ({ n: `inicio-${n}`, inicio: true, insignias: true, api: { ...NADA, ...api }, haz, ...extra });
const escribe = (sel, v) => async (page) => { await page.evaluate(([s, x]) => { const i = document.querySelector(s); i.value = x; i.dispatchEvent(new Event('input', { bubbles: true })); }, [sel, v]); };
const rapido = (...pasos) => async (page) => { await page.evaluate(() => { openQuickQuoteModal(); }); for (const p of pasos) await p(page); };
const clic = (sel) => (page) => page.evaluate((s) => { document.querySelector(s).click(); }, sel);
const EN_RAPIDO = { '/admin/metrics/home': VACIO, '/admin/products/autocomplete': [{ name: 'Caldera', price: 1200 }, { name: LARGO, price: 9999.99 }] };
const CLIENTES = [{ id: 1, name: 'Naki Pérez', phone: '+34012345678' }, { id: 2, name: LARGO, phone: '' }];
const INICIO = [
  inicio('vacio', { '/admin/metrics/home': VACIO }, ver('.home-checklist')),
  inicio('medio-lleno', { '/admin/metrics/home': MEDIO, '/admin/merchant': HECHO, '/admin/metrics/team': { ...EQUIPO, sinAsignar: null, inactive: [] } }, ver('#home-ver-equipo')),
  inicio('muy-lleno', TODO, async (page) => { for (const s of ['.home-checklist', '#home-ver-equipo', '#bot-handoffs-card', '#btn-ver-resumen-trimestre']) await ver(s)(page); }),
  inicio('operario', { '/admin/metrics/inicio': LLENO, '/admin/bot/handoffs': ESPERAN, '/admin/metrics/actividad-equipo': EQUIPO }, ver('.equipo-actividad'), { rol: 'tecnico' }),
  inicio('operario-vacio', { '/admin/metrics/inicio': VACIO }, ver('#activity-feed'), { rol: 'tecnico' }),
  inicio('sin-red', { '/admin/metrics/home': CAE }, ver('#kpi-grid button')),
  inicio('error-de-yaqu', { '/admin/metrics/home': FALLA }, ver('#kpi-grid button')),
  inicio('cargando', { '/admin/metrics/home': ESPERA }, ver('#kpi-grid .skeleton')),
  // Sin el negocio no se aplican preferencias: es el único final en el que los Top se quedan en rejilla.
  inicio('sin-negocio', { ...TODO, '/admin/merchant': FALLA }, ver('#home-ver-equipo')),
  inicio('bloques-quitados-y-vueltos', { ...TODO, '/admin/merchant': { ...HECHO, homePrefs: { hero: false, tops: false } } },
    async (page) => { await ver('#home-ver-equipo')(page); await page.evaluate(() => { applyHomePrefs({ kpis: false }); }); }),
  inicio('personalizar', { ...TODO, '/admin/merchant': { ...HECHO, homePrefs: { week: false } } }, async (page) => { await ver('.home-checklist')(page); await clic('#btn-home-prefs')(page); }),
  inicio('rapido', EN_RAPIDO, rapido(clic('#qq-add-line'))),
  inicio('rapido-tres-opciones', EN_RAPIDO, rapido(clic('[data-mode="tiers"]'), escribe('.qq-tier-price', '100'))),
  inicio('rapido-ida-y-vuelta', EN_RAPIDO, rapido(clic('[data-mode="tiers"]'), clic('[data-mode="single"]'))),
  inicio('rapido-cliente-hallado', { ...EN_RAPIDO, '/admin/customers': CLIENTES }, rapido(escribe('#qq-customer-input', 'naki'), ver('[data-new]'))),
  inicio('rapido-cliente-nuevo', { ...EN_RAPIDO, '/admin/customers': [] }, rapido(escribe('#qq-customer-input', 'zzz'), ver('#qq-customer-phone'))),
  inicio('rapido-producto', EN_RAPIDO, rapido(escribe('#qq-concept-0', 'cal'), ver('#qq-pdropdown-0'))),
  inicio('rapido-producto-en-opciones', EN_RAPIDO, rapido(clic('[data-mode="tiers"]'), escribe('#qq-tier-concept', 'cal'), ver('#qq-tier-pdropdown'))),
  inicio('rapido-con-aviso', EN_RAPIDO, rapido(clic('#qq-send'), ver('#qq-alert'))),
];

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
  ...INICIO,
].filter((e) => e.n.startsWith(FILTRO));

const browser = await chromium.launch({ args: ['--disable-gpu', '--disable-partial-raster', '--disable-lcd-text', '--num-raster-threads=1'] });
/** Los estilos calculados del Inicio (y su modal) con las pseudoclases forzadas en todos sus elementos. */
async function conEstadosForzados(page) {
  const cdp = await page.context().newCDPSession(page);
  await cdp.send('DOM.enable'); await cdp.send('CSS.enable');
  const { root } = await cdp.send('DOM.getDocument', { depth: 0 });
  const donde = '#view-container *, .modal-overlay *, #home-prefs-backdrop *';
  const { nodeIds } = await cdp.send('DOM.querySelectorAll', { nodeId: root.nodeId, selector: donde });
  const pasadas = [];
  for (const forcedPseudoClasses of [['hover'], ['focus', 'focus-visible', 'focus-within'], ['hover', 'active']]) {
    await Promise.all(nodeIds.map((nodeId) => cdp.send('CSS.forcePseudoState', { nodeId, forcedPseudoClasses })));
    pasadas.push({ n: forcedPseudoClasses.join('+'), els: await page.evaluate((sel) => [...document.querySelectorAll(sel)].map((x) => {
      const c = getComputedStyle(x); const s = {}; for (const p of c) s[p] = c.getPropertyValue(p); return { q: x.tagName.toLowerCase() + (x.id ? '#' + x.id : '') + (x.className && x.className.baseVal === undefined ? '.' + x.className : ''), s };
    }), donde) });
  }
  await cdp.detach();
  return pasadas;
}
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
  // Las cabeceras del documento se piden UNA vez por lado: pidiéndolas en cada página, alguna volvía sin la política y contaba 0 avisos.
  const doc = (await ctx.request.get('https://yaqu.app/dashboard/')).headers();
  if (!Object.keys(doc).some((k) => k.startsWith('content-security-policy'))) { console.error('PARO: el documento viene sin política CSP'); process.exit(5); }
  const r = { servidas: 0, abortadas: 0, errores: [], estados: {}, sw: [] };
  const cola = [...ESTADOS]; // tres estados a la vez por lado
  const uno = async (e) => {
    const page = await ctx.newPage();
    page.on('pageerror', (x) => r.errores.push(`${e.n}: ${x.message || x}`));
    await page.route('**/*', async (route) => {
      const req = route.request(); const u = new URL(req.url());
      if (u.hostname !== 'yaqu.app') return route.continue();
      if (req.method() !== 'GET') { r.abortadas++; return route.abort(); }
      if (u.pathname === '/admin/me' && e.rol) { const real = await route.fetch(); return route.fulfill(json(200, { ...(await real.json()), userRole: e.rol })); }
      const dado = e.api && e.api[u.pathname];
      const propio = typeof dado === 'function' ? dado() : dado; // los minutos de espera se cuentan al contestar
      if (propio === CAE) return route.abort();
      if (propio === ESPERA) return undefined;
      if (propio === FALLA) return route.fulfill(json(500, { error: 'internal_error' }));
      if (propio !== undefined) return route.fulfill(json(200, propio));
      if (u.pathname === '/admin/metrics/home') return route.fulfill(json(200, e.insignias ? HOME : { ...HOME, quotesAwaiting: 0, pendingCount: 0 }));
      if (u.pathname === '/admin/quote-requests') return route.fulfill(json(200, e.insignias ? [{ id: 1 }, { id: 2 }] : []));
      if (u.pathname === '/admin/search') return route.fulfill(json(200, e.busca || {}));
      if (u.pathname.startsWith('/dashboard/')) {
        const f = path.join(arbol, 'public', u.pathname.endsWith('/') ? u.pathname + 'index.html' : u.pathname);
        const tipo = TIPO[path.extname(f)];
        if (tipo && fs.existsSync(f)) {
          r.servidas++;
          const headers = tipo === 'text/html' ? { ...doc } : {};
          delete headers['content-length']; delete headers['content-encoding']; delete headers.etag;
          return route.fulfill({ status: 200, headers: { ...headers, 'content-type': `${tipo}; charset=utf-8` }, body: fs.readFileSync(f) });
        }
      }
      return route.continue();
    });
    await page.goto('https://yaqu.app/dashboard/', { waitUntil: e.n === 'inicio-cargando' ? 'load' : 'networkidle' });
    await page.waitForFunction(() => typeof window.renderAppView === 'function');
    // Hoja construida y no `<style>`: así el banco no añade un aviso CSP suyo a la cuenta.
    await page.evaluate(() => { const h = new CSSStyleSheet(); h.replaceSync('*,*::before,*::after{transition:none!important;animation:none!important;caret-color:transparent!important}'); document.adoptedStyleSheets = [...document.adoptedStyleSheets, h]; });
    await page.waitForTimeout(700);
    const alCargar = await page.evaluate(() => window.__csp.splice(0));
    if (e.haz) await e.haz(page);
    if (!e.foco) await page.evaluate(() => { document.activeElement?.blur?.(); });
    await page.waitForTimeout(400);
    const foto = `${w}-${e.n}-${etiqueta}.png`;
    await page.screenshot({ path: path.join(OUT, foto), fullPage: !!e.inicio });
    const forzados = e.inicio ? await conEstadosForzados(page) : [];
    const d = await page.evaluate((bloque) => {
      const caja = bloque && document.querySelector(bloque);
      const r = caja && caja.getBoundingClientRect();
      const de = (x) => { const c = getComputedStyle(x); const o = {}; for (const p of c) o[p] = c.getPropertyValue(p); return o; };
      return { bloque: r && { ancho: document.documentElement.scrollWidth,
          tarjetas: [...caja.children].map((x) => { const c = x.getBoundingClientRect(); return [c.left, c.top - r.top, c.width, c.height].map(Math.round); }) },
        despues: window.__csp, sw: window.__sw, clases: [...document.querySelectorAll('[class]')].flatMap((x) => [...x.classList]),
        els: [...document.body.querySelectorAll('*')].filter((x) => x.tagName !== 'SCRIPT').map((x) => ({ zona: !caja ? '' : caja.contains(x) ? 'dentro' : x.contains(caja) ? 'contiene' : '', q: x.tagName.toLowerCase() + (x.id ? '#' + x.id : ''), s: de(x) })) };
    }, BLOQUE);
    const resto = BLOQUE && foto.replace('.png', '-resto.png');
    if (resto) {
      await page.evaluate((b) => { const h = new CSSStyleSheet(); h.replaceSync(`${b}{display:none!important}`); document.adoptedStyleSheets = [...document.adoptedStyleSheets, h]; }, BLOQUE);
      await page.screenshot({ path: path.join(OUT, resto), fullPage: !!e.inicio });
    }
    const cuenta = (l) => { const o = {}; for (const v of l) { const k = `${v.d} ${v.f}`; o[k] = (o[k] || 0) + 1; } return o; };
    r.estados[e.n] = { foto, resto, csp: cuenta([...alCargar, ...d.despues]), clases: d.clases, els: d.els, forzados, bloque: d.bloque };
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
const DEL_INICIO = [...fs.readFileSync(path.join(DESPUES, 'public/dashboard/css/styles.css'), 'utf8').split('SCRUM-1637e · EL INICIO')[1]?.split('fin del bloque SCRUM-1637e')[0].replace(/^[\s\S]*?\*\//, '').replace(/\/\*[\s\S]*?\*\//g, '').replace(/\{[^}]*\}/g, ' ').matchAll(/\.([a-z][\w-]*)/g) || []].map((m) => m[1]);
const NUEVAS = !'firma'.startsWith(FILTRO.slice(0, 5)) ? [...new Set(DEL_INICIO)] : ['global-search__caja', 'global-search__lupa', 'firma-pad__titulo', 'firma-pad__pista', 'firma-pad__concepto', 'firma-pad__cantidad', 'firma-pad__sin-lineas'];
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
      else x.els.forEach((el, i) => { if (el.zona === 'dentro') return; for (const p in el.s) if (!(el.zona === 'contiene' && DEL_ALTO.includes(p)) && el.s[p] !== y.els[i].s[p]) { estilos++; if (salida.diferencias.length < 60) salida.diferencias.push(`${w} ${e.n} ${el.q} ${p}: ${el.s[p]} → ${y.els[i].s[p]}`); } });
      let forzadosDistintos = 0, mirados = 0;
      if (!BLOQUE) x.forzados.forEach((p, k) => { const q = y.forzados[k]; mirados += p.els.length;
        if (p.els.length !== q.els.length) { forzadosDistintos = `elementos ${p.els.length} → ${q.els.length}`; return; }
        p.els.forEach((el, i) => { for (const c in el.s) if (el.s[c] !== q.els[i].s[c]) { forzadosDistintos++; if (salida.diferencias.length < 60) salida.diferencias.push(`${w} ${e.n} :${p.n} ${el.q} ${c}: ${el.s[c]} → ${q.els[i].s[c]}`); } }); });
      const suma = (o, f) => Object.entries(o.csp).filter(([k]) => !f || k.endsWith(' ' + f)).reduce((n, [, v]) => n + v, 0);
      const DOC = 'documento';
      const fila = { ancho: w, estado: e.n, elementos: x.els.length, pixelesDistintos: pixeles(x.resto || x.foto, y.resto || y.foto), estilosDistintos: estilos,
        csp: `${suma(x)} → ${suma(y)}`, cspPad: `${suma(x, 'signaturePad.js')} → ${suma(y, 'signaturePad.js')}`, cspDocumento: `${suma(x, DOC)} → ${suma(y, DOC)}`, porFichero: [x.csp, y.csp] };
      if (BLOQUE) Object.assign(fila, { conElBloque: pixeles(x.foto, y.foto), bloqueAntes: x.bloque, bloqueDespues: y.bloque });
      if (e.inicio) Object.assign(fila, { cspInicio: `${suma(x, 'homeView.js')} → ${suma(y, 'homeView.js')}`, forzadosDistintos, forzadosMirados: mirados });
      if (fila.pixelesDistintos !== 0 || fila.estilosDistintos !== 0 || forzadosDistintos !== 0) mal++;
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
