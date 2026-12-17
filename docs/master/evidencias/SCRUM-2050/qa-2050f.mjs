// SCRUM-2050f (S2) · QA en yaqu.app de los selectores y de los dos textos de clientes. SOLO cuenta +qa (46).
//
// NO importa nada: solo deja pasar /import/analizar, que no escribe; cualquier otra petición que no sea GET se aborta.
// Los ficheros son los de SCRUM-1956t (clientes inventados). Cuenta clientes, productos y proveedores antes y después.
// La cookie no se imprime.  Uso: node qa-2050f.mjs <carpeta de fotos>
import { createRequire } from 'node:module';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const require = createRequire('C:/Users/Admin/AppData/Local/npm-cache/_npx/e41f203b7505f1fb/node_modules/');
const { chromium } = require('playwright-core');
const OUT = process.argv[2];
if (!OUT) { console.error('uso: node qa-2050f.mjs <carpeta>'); process.exit(3); }
fs.mkdirSync(OUT, { recursive: true });
const FIX = path.join(path.dirname(fileURLToPath(import.meta.url)), '../../../../tests/fixtures/scrum1956t');
const cookie = fs.readFileSync('C:/Users/Admin/.yaqu-qa-sesion.txt', 'utf8').trim().replace(/^pf_session=/, '').split(';')[0];
const ACCEPT = '.csv,.txt,.xlsx,.ods,.docx';
const NO_ADMITIDO = 'Este archivo no lo podemos leer. Guárdalo como Excel (.xlsx) o CSV y vuelve a subirlo.';
const ILEGIBLE = 'No hemos podido leer el archivo. Ábrelo en Excel, guárdalo otra vez y vuelve a subirlo.';
const ROTO = { name: 'roto.xlsx', mimeType: 'application/octet-stream', buffer: Buffer.from('PK\x03\x04roto', 'latin1') };
let fallos = 0;
const ver = (bien, texto) => { if (!bien) fallos++; console.log(`${bien ? 'BIEN' : 'MAL '} · ${texto}`); };

const browser = await chromium.launch();
try {
  for (const ancho of [390, 1280]) {
    const movil = ancho === 390;
    const ctx = await browser.newContext({ viewport: { width: ancho, height: movil ? 844 : 800 }, deviceScaleFactor: movil ? 2 : 1, isMobile: movil, hasTouch: movil, serviceWorkers: 'block', locale: 'es-ES', timezoneId: 'Europe/Madrid' });
    await ctx.addCookies([{ name: 'pf_session', value: cookie, domain: 'yaqu.app', path: '/', secure: true, httpOnly: true }]);
    const get = async (r) => { const x = await ctx.request.get(`https://yaqu.app${r}`); if (x.status() !== 200) throw new Error(`NO PUDE MIRAR: ${r} → ${x.status()}`); return x.json(); };
    if ((await get('/admin/merchant')).id !== 46) throw new Error('la sesión no es la de la 46: paro');
    const contar = async () => {
      const n = {};
      for (const que of ['customers', 'products', 'providers']) {
        const j = await get(`/admin/${que}`);
        const lista = Array.isArray(j) ? j : j.items;
        if (!Array.isArray(lista)) throw new Error(`NO PUDE MIRAR: /admin/${que} no trae lista`);
        n[que] = j.total ?? lista.length;
      }
      return JSON.stringify(n);
    };
    const antes = await contar();
    const page = await ctx.newPage();
    const errores = [];
    page.on('pageerror', (e) => errores.push(String(e.message || e)));
    await page.route('**/*', (route) => {
      const r = route.request(); const u = new URL(r.url());
      if (r.method() === 'GET' || (u.hostname === 'yaqu.app' && /^\/admin\/(customers|products|providers)\/import\/analizar$/.test(u.pathname))) return route.continue();
      return route.abort();
    });
    const abrir = async (vista, boton) => {
      await page.goto('about:blank'); // misma URL con el mismo #: sin esto no recarga y la modal anterior tapa el botón
      await page.goto(`https://yaqu.app/dashboard/?v=${vista}#${vista}`, { waitUntil: 'networkidle' });
      await page.getByRole('button', { name: boton }).click();
      await page.waitForSelector('#imp-fichero', { state: 'attached' });
    };
    const subir = async (f) => {
      const [r] = await Promise.all([page.waitForResponse((x) => /\/import\/analizar$/.test(x.url())), page.setInputFiles('#imp-fichero', f)]);
      const cuerpo = await r.json().catch(() => ({}));
      return `${r.headers().date} · ${r.status()} ${cuerpo.error || cuerpo.origen || ''}`;
    };
    for (const [vista, boton] of [['products', '⬆ Importar productos'], ['providers', '⬆ Importar proveedores'], ['customers', '⬆ Importar clientes']]) {
      await abrir(vista, boton);
      const accept = await page.getAttribute('#imp-fichero', 'accept');
      ver(accept === ACCEPT, `${ancho} · ${vista}: el selector ofrece ${accept}`);
    }
    for (const [nombre, f, esperado] of [['pdf', path.join(FIX, 'tabla.pdf'), NO_ADMITIDO], ['xls', path.join(FIX, 'clientes.xls'), NO_ADMITIDO], ['roto', ROTO, ILEGIBLE]]) {
      await abrir('customers', '⬆ Importar clientes');
      const resp = await subir(f);
      await page.waitForSelector('#imp-alert.error', { state: 'visible' });
      const dice = (await page.locator('#imp-alert').innerText()).trim();
      ver(dice === esperado, `${ancho} · clientes, ${nombre} (${resp}): «${dice}»`);
      await page.screenshot({ path: path.join(OUT, `qa-2050f-${ancho}-${nombre}.png`) });
    }
    for (const nombre of ['clientes.ods', 'tabla.docx']) {
      await abrir('customers', '⬆ Importar clientes');
      const resp = await subir(path.join(FIX, nombre));
      await page.waitForSelector('#imp-recuento', { state: 'visible' });
      const dice = (await page.locator('#imp-recuento').innerText()).replace(/\s+/g, ' ').trim();
      ver(/^Entraron 4 filas/.test(dice), `${ancho} · clientes, ${nombre} (${resp}): «${dice}»`);
      await page.screenshot({ path: path.join(OUT, `qa-2050f-${ancho}-${nombre.split('.')[1]}.png`) });
    }
    const despues = await contar();
    ver(antes === despues, `${ancho} · no se ha escrito nada: ${antes} → ${despues}`);
    ver(errores.length === 0, `${ancho} · errores de página: ${errores.length} ${errores.join(' | ')}`);
    await ctx.close();
  }
} finally { await browser.close(); }
console.log(`fallos: ${fallos}`);
process.exitCode = fallos ? 1 : 0;
