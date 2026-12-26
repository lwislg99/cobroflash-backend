// SCRUM-1769c · BANCO de navegador: buscar al cliente en «Trabajo nuevo» TECLEANDO, a 390 y 1280 px.
//
// Abre yaqu.app con la cuenta QA (merchant 46; si no es la 46, PARA) y sirve `/dashboard/**` desde el árbol. La lista de
// clientes se contesta aquí, con nombres inventados. 🔴 NO SE GUARDA NADA: el alta de trabajo se contesta aquí y todo lo
// demás que no es GET se aborta. Uso: node banco-buscar-cliente.mjs <carpeta de salida> <árbol>
import { createRequire } from 'node:module';
import fs from 'node:fs';
import path from 'node:path';

const [OUT, ARBOL] = process.argv.slice(2);
if (!ARBOL) { console.error('uso: node banco-buscar-cliente.mjs <salida> <árbol>'); process.exit(3); }
const { chromium } = createRequire('C:/Users/Admin/AppData/Local/npm-cache/_npx/e41f203b7505f1fb/node_modules/')('playwright-core');
fs.mkdirSync(OUT, { recursive: true });
const cookie = fs.readFileSync('C:/Users/Admin/.yaqu-qa-sesion.txt', 'utf8').trim().replace(/^pf_session=/, '').split(';')[0];
const json = (body) => ({ status: 200, contentType: 'application/json', body: JSON.stringify(body) });
const TIPO = { '.html': 'text/html', '.js': 'application/javascript', '.css': 'text/css' };
const POCOS = [
  { id: 901, name: 'José Pérez Núñez', phone: '+34012345671', internalRef: 'OBRA-7', numero: 1 }, { id: 902, name: 'Ñaki Etxeberria', numero: 2 },
  { id: 903, name: 'Comunidad de Propietarios de la Avenida de la Constitución número ciento catorce', phone: '+34012345673', numero: 3 },
];
const MUCHOS = [...Array.from({ length: 120 }, (_, i) => ({ id: i + 1, name: `Vecino Pérez ${i + 1}`, numero: i + 10 })), ...POCOS];
const CASOS = [
  { n: 'ninguno', clientes: [], teclea: null, botones: 0, nota: '' },
  { n: 'pocos-sin-teclear', clientes: POCOS, teclea: null, botones: 0, nota: '' },
  { n: 'pocos-perez', clientes: POCOS, teclea: 'Perez', botones: 1, nota: '' },
  { n: 'pocos-naki', clientes: POCOS, teclea: 'Naki', botones: 1, nota: '' },
  { n: 'pocos-perez-jose', clientes: POCOS, teclea: 'perez jose', botones: 1, nota: '', elige: '901' },
  { n: 'pocos-peres', clientes: POCOS, teclea: 'Peres', botones: 1, nota: 'No hay ningún «Peres». ¿Es alguno de estos?' },
  { n: 'pocos-nadie', clientes: POCOS, teclea: 'zzzz', botones: 0, nota: 'Sin resultados para tu búsqueda' },
  { n: 'pocos-nombre-largo', clientes: POCOS, teclea: 'constitucion', botones: 1, nota: '' },
  { n: 'mas-de-cien-perez', clientes: MUCHOS, teclea: 'perez', botones: 4, nota: '' },
  { n: 'mas-de-cien-peres', clientes: MUCHOS, teclea: 'peres', botones: 4, nota: 'No hay ningún «peres». ¿Es alguno de estos?' },
];

const browser = await chromium.launch();
const filas = [], errores = [];
let mal = 0;
async function ancho(w) {
  const movil = w < 800;
  const ctx = await browser.newContext({ viewport: { width: w, height: movil ? 844 : 800 }, isMobile: movil, hasTouch: movil, serviceWorkers: 'block', locale: 'es-ES', timezoneId: 'Europe/Madrid', reducedMotion: 'reduce' });
  await ctx.addCookies([{ name: 'pf_session', value: cookie, domain: 'yaqu.app', path: '/', secure: true, httpOnly: true }]);
  if (Number((await (await ctx.request.get('https://yaqu.app/admin/merchant')).json()).id) !== 46) { console.error('PARO: la sesión no es la 46'); process.exit(4); }
  const page = await ctx.newPage();
  let caso = null, mandado = null;
  page.on('pageerror', (e) => errores.push(`${w} ${caso?.n}: ${e.message}`));
  await page.route('**/*', async (route) => {
    const req = route.request(); const u = new URL(req.url());
    if (u.hostname !== 'yaqu.app') return route.continue();
    if (req.method() === 'POST' && u.pathname === '/admin/jobs') { mandado = JSON.parse(req.postData()); return route.fulfill(json({ id: 1 })); }
    if (req.method() !== 'GET') return route.abort();
    if (caso && u.pathname === '/admin/customers') return route.fulfill(json(caso.clientes));
    if (u.pathname.startsWith('/dashboard/')) {
      const f = path.join(ARBOL, 'public', u.pathname.endsWith('/') ? u.pathname + 'index.html' : u.pathname);
      if (TIPO[path.extname(f)] && fs.existsSync(f)) return route.fulfill({ status: 200, contentType: `${TIPO[path.extname(f)]}; charset=utf-8`, body: fs.readFileSync(f) });
    }
    return route.continue();
  });
  await page.goto('https://yaqu.app/dashboard/', { waitUntil: 'networkidle' });
  await page.waitForFunction(() => typeof window.renderAppView === 'function');
  for (const c of CASOS) {
    caso = c; mandado = null;
    await page.evaluate(() => { document.querySelectorAll('.modal-overlay').forEach((x) => x.remove()); abrirModalTrabajoNuevo(() => {}); });
    await page.waitForFunction((n) => document.querySelectorAll('#tn-cliente option').length === n + 2, c.clientes.length);
    if (c.teclea) { await page.click('#tn-buscar-cliente'); await page.keyboard.type(c.teclea); }
    await page.waitForTimeout(150);
    await page.screenshot({ path: path.join(OUT, `${w}-${c.n}.png`) });
    const m = await page.evaluate(() => {
      const q = (s) => document.querySelector(s); const alto = (x) => Math.round(x.getBoundingClientRect().height);
      const cuerpo = q('.modal-overlay .modal');
      return { buscador: q('#tn-buscar-cliente').hidden ? null : alto(q('#tn-buscar-cliente')), botones: [...document.querySelectorAll('#tn-cliente-lista button')].map(alto),
        nota: q('#tn-cliente-nota').textContent, elegido: q('#tn-cliente').value, segunda: q('#tn-cliente').options[1].text,
        desborda: Math.max(cuerpo.scrollWidth - cuerpo.clientWidth, document.documentElement.scrollWidth - innerWidth) };
    });
    let fin = '';
    if (c.elige) {
      await page.click('#tn-cliente-lista button');
      const tras = await page.evaluate(() => [document.querySelector('#tn-cliente').value, document.querySelector('#tn-buscar-cliente').value, document.querySelector('#tn-cliente-lista').hidden]);
      await page.screenshot({ path: path.join(OUT, `${w}-${c.n}-elegido.png`) });
      await page.click('#tn-crear'); await page.waitForTimeout(150);
      fin = JSON.stringify([...tras, mandado?.customerId]);
    }
    const bien = m.botones.length === c.botones && m.nota === c.nota && m.elegido === '' && m.segunda === '+ Nuevo cliente' && m.desborda <= 0
      && (m.buscador === null) === (c.clientes.length === 0) && (m.buscador === null || m.buscador >= 44) && m.botones.every((b) => b >= 44)
      && (!c.elige || fin === JSON.stringify([c.elige, '', true, Number(c.elige)]));
    if (!bien) mal++;
    filas.push({ ancho: w, caso: c.n, bien, ...m, ...(fin && { alElegir: fin }) });
  }
  await ctx.close();
}
try { await Promise.all([ancho(390), ancho(1280)]); } finally { await browser.close(); }
fs.writeFileSync(path.join(OUT, 'medida-buscar-cliente.json'), JSON.stringify({ cuando: new Date().toISOString(), errores, filas }, null, 1) + '\n');
for (const f of filas) console.log(JSON.stringify(f));
console.log(`${filas.length} pasadas · ${mal} mal · errores de página: ${errores.length ? errores.join(' | ') : 'ninguno'}`);
process.exit(mal || errores.length ? 1 : 0);
