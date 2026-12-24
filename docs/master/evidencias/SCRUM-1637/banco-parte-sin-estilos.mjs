// SCRUM-1637c · BANCO: la ficha del parte, ANTES y DESPUÉS de sacar sus `style="…"` a clases.
//
// Abre yaqu.app con la cuenta QA (merchant 46; si no es la 46, PARA) y sirve `parteDetailView.js` y `styles.css` de cada
// lado. La cookie sale de `C:/Users/Admin/.yaqu-qa-sesion.txt` y no se imprime.
// 🔴 NO SE GUARDA NI SE FIRMA NADA: todo lo que no es GET se aborta, salvo el dictado, que se contesta aquí. Los partes
// son los de QA; las líneas se les ponen solo en el navegador.
// Compara, por estado y ancho: ① la captura entera, píxel a píxel; ② TODOS los estilos calculados de TODOS los
// elementos; ③ los avisos de la política CSP (evento `securitypolicyviolation`), por fichero que los causa.
// Uso: node banco-parte-sin-estilos.mjs <salida> <árbol-antes> <árbol-después>
import { createRequire } from 'node:module';
import fs from 'node:fs';
import path from 'node:path';

const [OUT, ANTES, DESPUES] = process.argv.slice(2);
if (!DESPUES) { console.error('uso: node banco-parte-sin-estilos.mjs <salida> <antes> <después>'); process.exit(3); }
const { chromium } = createRequire('C:/Users/Admin/AppData/Local/npm-cache/_npx/e41f203b7505f1fb/node_modules/')('playwright-core');
const { PNG } = createRequire(path.join(DESPUES, 'package.json'))('pngjs');
fs.mkdirSync(OUT, { recursive: true });
const cookie = fs.readFileSync('C:/Users/Admin/.yaqu-qa-sesion.txt', 'utf8').trim().replace(/^pf_session=/, '').split(';')[0];
const json = (status, body) => ({ status, contentType: 'application/json', body: JSON.stringify(body) });
const PIEZAS = ['/dashboard/js/parteDetailView.js', '/dashboard/css/styles.css'];
const BORRADOR = Number(process.env.PARTE_BORRADOR || 19), FIRMADO = Number(process.env.PARTE_FIRMADO || 14);

const ANCHOS = (process.env.ANCHOS || '390,1280').split(',').map(Number);
const LINEAS = [
  { id: 'l1', bloque: 'mano_obra', unds: 2, descripcion: 'Revisión de la caldera y purgado de radiadores', datosNoRespaldados: ['radiadores', '3/4"'] },
  { id: 'l2', bloque: 'materiales', unds: 1, descripcion: 'Válvula de seguridad' },
];
const AVISOS = { cantidadesRetiradas: 'Falta la cantidad', datosRetirados: 'AVISO', sin_lineas_reconocidas: 'No he reconocido líneas' };
const PROPUESTA = { propuesta: { vacia: false, minutos: null,
  mano_obra: [{ descripcion: 'Cambio de grifo de la cocina y sellado del fregadero con silicona', unds: 1 }],
  materiales: [{ descripcion: 'Latiguillo', unds: null }],
  sinBloque: [{ descripcion: 'Retirada de escombro', unds: 3 }],
  datosRetirados: [{ descripcion: 'Latiguillo', tokens: ['Latiguillo'] }] }, avisos: AVISOS };
const VACIA = { propuesta: { vacia: true, mano_obra: [], materiales: [], sinBloque: [], datosRetirados: [] }, avisos: AVISOS };

const ESTADOS = [
  { n: 'sin-firmar-vacio', id: BORRADOR, lineas: [] },
  { n: 'sin-firmar-lineas', id: BORRADOR, lineas: LINEAS },
  { n: 'sin-firmar-dictado', id: BORRADOR, lineas: LINEAS, dictado: PROPUESTA },
  { n: 'sin-firmar-dictado-vacio', id: BORRADOR, lineas: LINEAS, dictado: VACIA },
  { n: 'firmandose', id: BORRADOR, lineas: LINEAS, pad: true },
  { n: 'firmado', id: FIRMADO },
  { n: 'firmado-sin-lineas', id: FIRMADO, lineas: [] },
];

const browser = await chromium.launch();
async function lado(etiqueta, arbol, w) {
  const movil = w < 800;
  const ctx = await browser.newContext({ viewport: { width: w, height: movil ? 844 : 800 }, isMobile: movil, hasTouch: movil,
    serviceWorkers: 'block', locale: 'es-ES', timezoneId: 'Europe/Madrid', reducedMotion: 'reduce' });
  await ctx.addCookies([{ name: 'pf_session', value: cookie, domain: 'yaqu.app', path: '/', secure: true, httpOnly: true }]);
  const yo = await (await ctx.request.get('https://yaqu.app/admin/merchant')).json();
  if (Number(yo.id) !== 46) { console.error('PARO: la sesión no es la 46'); process.exit(4); }
  await ctx.addInitScript(() => {
    window.__csp = [];
    document.addEventListener('securitypolicyviolation', (e) => window.__csp.push({ d: e.effectiveDirective, f: String(e.sourceFile || 'documento').split('/').pop().split('?')[0] }));
  });
  const page = await ctx.newPage();
  let caso = null;
  const r = { servidas: 0, abortadas: 0, errores: [], estados: {} };
  page.on('pageerror', (e) => r.errores.push(String(e.message || e)));
  await page.route('**/*', async (route) => {
    const req = route.request(); const u = new URL(req.url());
    if (u.hostname !== 'yaqu.app') return route.continue();
    if (caso?.dictado && req.method() === 'POST' && /^\/admin\/partes\/\d+\/dictado$/.test(u.pathname)) return route.fulfill(json(200, caso.dictado));
    if (req.method() !== 'GET') { r.abortadas++; return route.abort(); }
    if (PIEZAS.includes(u.pathname)) {
      r.servidas++;
      return route.fulfill({ status: 200, contentType: u.pathname.endsWith('.css') ? 'text/css; charset=utf-8' : 'application/javascript; charset=utf-8',
        body: fs.readFileSync(path.join(arbol, 'public', u.pathname)) });
    }
    if (caso?.lineas && u.pathname === `/admin/partes/${caso.id}`) {
      const j = await (await route.fetch()).json();
      (j.parte || j).lineas = caso.lineas;
      return route.fulfill(json(200, j));
    }
    return route.continue();
  });
  await page.goto('https://yaqu.app/dashboard/', { waitUntil: 'networkidle' });
  await page.waitForFunction(() => typeof window.renderAppView === 'function');
  await page.addStyleTag({ content: '*,*::before,*::after{transition:none!important;animation:none!important;caret-color:transparent!important}' });
  for (const e of ESTADOS) {
    caso = e;
    await page.evaluate(() => { localStorage.clear(); document.querySelector('[data-parte-firmas]')?.remove(); window.__csp.length = 0; });
    await page.evaluate((id) => { window.renderAppView('parte-detail', { parteId: id }); }, e.id);
    await page.waitForSelector('[data-parte-firmas]', { timeout: 20000, state: 'attached' });
    await page.waitForTimeout(900);
    if (e.dictado) {
      await page.evaluate(() => {
        document.querySelectorAll('[data-parte-dictado], [data-parte-dictado] [hidden]').forEach((x) => { x.hidden = false; });
        const t = document.querySelector('[data-dictado-texto]'); t.value = 'he cambiado el grifo'; t.dispatchEvent(new Event('input', { bubbles: true }));
        document.querySelector('[data-dictado-ordenar]').click();
      });
      await page.waitForSelector('[data-propuesta], [data-propuesta-vacia]', { timeout: 8000 });
    }
    if (e.pad) { await page.evaluate(() => document.querySelector('[data-parte-firmar]').click()); await page.waitForSelector('canvas', { timeout: 8000 }); }
    await page.evaluate(() => { document.activeElement?.blur?.(); scrollTo(0, 0); });
    await page.waitForTimeout(500);
    const foto = `${w}-${e.n}-${etiqueta}.png`;
    await page.screenshot({ path: path.join(OUT, foto), fullPage: true });
    const d = await page.evaluate(() => {
      const raiz = document.querySelector('.view-container') || document.querySelector('main');
      const de = (x) => { const c = getComputedStyle(x); const o = {}; for (const p of c) o[p] = c.getPropertyValue(p); return o; };
      const els = [...raiz.querySelectorAll('*'), ...document.querySelectorAll('.modal-overlay *')];
      const csp = {}; for (const v of window.__csp) { const k = `${v.d} ${v.f}`; csp[k] = (csp[k] || 0) + 1; }
      return { csp, clases: [...raiz.querySelectorAll('[class]')].flatMap((x) => [...x.classList]), enLinea: raiz.querySelectorAll('[style]').length,
        els: els.map((x) => ({ q: x.tagName.toLowerCase() + [...x.attributes].filter((a) => a.name.startsWith('data-')).map((a) => `[${a.name}]`).join(''), s: de(x) })) };
    });
    r.estados[e.n] = { foto, ...d };
  }
  await ctx.close();
  return r;
}

const pixeles = (a, b) => {
  const [x, y] = [a, b].map((f) => PNG.sync.read(fs.readFileSync(path.join(OUT, f))));
  if (x.width !== y.width || x.height !== y.height) return `tamaño ${x.width}x${x.height} → ${y.width}x${y.height}`;
  let n = 0; for (let i = 0; i < x.data.length; i += 4) if (x.data.readUInt32LE(i) !== y.data.readUInt32LE(i)) n++;
  return n;
};
const NUEVAS = ['parte-no-dictado', 'parte-no-dictado-texto', 'parte-sin-lineas', 'parte-lineas', 'parte-salida-trabajo', 'parte-falta-cantidad',
  'parte-propuesta-vacia', 'parte-propuesta-titulo', 'parte-propuesta-lista', 'parte-propuesta-linea'];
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
      const suma = (o, f) => Object.entries(o.csp).filter(([k]) => !f || k.endsWith(f)).reduce((n, [, v]) => n + v, 0);
      const fila = { ancho: w, estado: e.n, elementos: x.els.length, pixelesDistintos: pixeles(x.foto, y.foto), estilosDistintos: estilos,
        cspAntes: suma(x), cspDespues: suma(y), cspParteAntes: suma(x, 'parteDetailView.js'), cspParteDespues: suma(y, 'parteDetailView.js'), restoDespues: y.csp, styleEnLinea: `${x.enLinea} → ${y.enLinea}` };
      if (fila.pixelesDistintos !== 0 || fila.estilosDistintos !== 0) mal++;
      salida.filas.push(fila);
    }
    salida[w] = { servidas: [a.servidas, d.servidas], abortadas: [a.abortadas, d.abortadas], errores: [...a.errores, ...d.errores] };
  }
} finally { await browser.close(); fs.writeFileSync(path.join(OUT, 'medida.json'), JSON.stringify(salida, null, 1) + '\n'); }
for (const f of salida.filas) console.log(JSON.stringify(f));
console.log(JSON.stringify(ANCHOS.map((w) => salida[w])));
console.log('clases nuevas sin ejercitar:', NUEVAS.filter((c) => !vistas.has(c)).join(' ') || 'ninguna');
console.log(salida.diferencias.join('\n'));
console.log(`${salida.filas.length} pasadas · ${mal} con diferencias`);
process.exit(mal ? 1 : 0);
