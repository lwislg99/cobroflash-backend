// SCRUM-2050 (S2) · BANCO de navegador de la pantalla del importador de productos y proveedores, a 390 y a 1280.
//
// Panel de yaqu.app con la cuenta QA (merchant 46; para si no lo es) y el front de ESTA rama (`--arbol`).
// 🔴 EN PRODUCCIÓN NO SE ESCRIBE NADA: `…/import/analizar` y `…/import/ejecutar` se contestan AQUÍ, con el servidor
// REAL compilado (`dist/`) y las altas dobladas. Cualquier otra petición que no sea GET se ABORTA y se apunta.
// La cookie sale de `C:/Users/Admin/.yaqu-qa-sesion.txt` y no se imprime. Ficheros SINTÉTICOS, elegidos en el `<input>`.
//
// Uso: node banco-pantalla.mjs <salida> --arbol <carpeta con public/ y dist/>
import { createRequire } from 'node:module';
import { pathToFileURL } from 'node:url';
import fs from 'node:fs';
import path from 'node:path';

const require = createRequire('C:/Users/Admin/AppData/Local/npm-cache/_npx/e41f203b7505f1fb/node_modules/');
const { chromium } = require('playwright-core');
const OUT = process.argv[2];
const ARBOL = process.argv[process.argv.indexOf('--arbol') + 1];
if (!OUT || !fs.existsSync(path.join(ARBOL, 'public/dashboard/js/importadorCatalogo.js'))) { console.error('uso: node banco-pantalla.mjs <salida> --arbol <carpeta>'); process.exit(3); }
const dist = (f) => import(pathToFileURL(path.join(ARBOL, 'dist/modules/system/domain/importadorCatalogo', f)).href);
const { prepararImportacion } = await dist('peticion.js');
const { ejecutarCatalogo } = await dist('ejecutar.js');
const FICHA = { products: (await dist('productos.js')).fichaDeProductos, providers: (await dist('proveedores.js')).fichaDeProveedores };
fs.mkdirSync(OUT, { recursive: true });
const cookie = fs.readFileSync('C:/Users/Admin/.yaqu-qa-sesion.txt', 'utf8').trim().replace(/^pf_session=/, '').split(';')[0];
const TIPOS = { '.js': 'application/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8' };

const fichero = (name, texto) => ({ name, mimeType: 'text/csv', buffer: Buffer.from(texto, 'utf8') });
const TARIFA = fichero('tarifa.csv', [
  'Código;Producto;PVP;Coste;Ud;Familia',
  'G-01;Grifo monomando de lavabo con aireador y latiguillos;12,50;8,00;ud;Baño',
  'C-02;Codo de cobre 15 mm;3,63;1,20;ud;Cobre',
  'C-03;Caldera de condensación 24 kW con kit de evacuación;12.099,88;13.500,00;ud;Calor',
  'C-04;Pieza sin precio;;1,00;ud;Cobre',
].join('\n'));
const DUDOSA = fichero('dudosa.csv', 'Nombre;Precio\nCaldera;1.234\nTubo;15');
const PROVEEDORES = fichero('proveedores.csv', 'Proveedor;Teléfono;Email;NIF\nSuministros Alfa de Ejemplo SL;611223344;pedidos.de.material.alfa@example.com;\nTubos Beta;12;beta@example;X1');

const medida = { cuando: new Date().toISOString(), arbol: ARBOL, abortadas: [], servidas: 0, pasadas: {} };

async function contestar(route, que, paso) {
  const p = await prepararImportacion(JSON.parse(route.request().postData() || '{}'), FICHA[que], paso);
  const [status, body] = !p.ok ? [p.status, { error: p.error, max: p.max }]
    : paso === 'analizar' ? [200, { ok: true, huella: p.huella, codificacion: p.tabla.codificacion, ...p.plan }]
      : [200, { ok: true, ...(await ejecutarCatalogo(p.plan, async () => 'creada')) }];
  return route.fulfill({ status, contentType: 'application/json', body: JSON.stringify(body) });
}

/** Lo que hay a la vista: desbordes, alto de cada control, contraste de los textos nuevos y qué está escondido. */
const leer = () => {
  const lum = (rgb) => { const [r, g, b] = rgb.match(/\d+(\.\d+)?/g).slice(0, 3).map(Number).map((v) => { v /= 255; return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; }); return 0.2126 * r + 0.7152 * g + 0.0722 * b; };
  const fondo = (el) => { for (let e = el; e; e = e.parentElement) { const c = getComputedStyle(e).backgroundColor; if (c && !/rgba\(0, 0, 0, 0\)|transparent/.test(c)) return c; } return 'rgb(255,255,255)'; };
  const contraste = (el) => { const a = lum(getComputedStyle(el).color); const b = lum(fondo(el)); return Math.round(((Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05)) * 100) / 100; };
  const visible = (el) => !!el && el.getClientRects().length > 0;
  const modal = document.querySelector('.imp-modal'); const cuerpo = modal && modal.querySelector('.modal-body');
  const controles = modal ? [...modal.querySelectorAll('.segmented-option, .imp-rol, #imp-cabecera, button')].filter(visible) : [];
  return {
    paginaDesborda: document.scrollingElement.scrollWidth > innerWidth,
    modalDesborda: cuerpo ? cuerpo.scrollWidth > cuerpo.clientWidth + 1 : null,
    controles: controles.length,
    menoresDe44: controles.map((e) => [(e.id || e.className).slice(0, 40), Math.round(e.getBoundingClientRect().height)]).filter((x) => x[1] < 44),
    preguntas: [...document.querySelectorAll('.imp-pregunta')].filter(visible).map((f) => ({
      texto: f.querySelector('legend').textContent, contraste: contraste(f.querySelector('legend')),
      respuestas: [...f.querySelectorAll('.segmented-option')].map((o) => ({ texto: o.textContent, contraste: contraste(o), puesta: o.querySelector('input').checked, seCorta: o.scrollWidth > o.clientWidth })),
    })),
    foco: document.activeElement && document.activeElement.name ? document.activeElement.name : null,
    seVe: Object.fromEntries(['#imp-recuento', '#imp-problemas', '#imp-detalle', '#imp-importar', '#imp-revisa'].map((s) => [s, visible(document.querySelector(s))])),
    recuento: (document.querySelector('#imp-recuento') || {}).textContent || null,
    boton: (document.querySelector('#imp-importar') || {}).textContent || null,
    problemas: (document.querySelector('#imp-problemas') || {}).innerText || null,
    filas: [...document.querySelectorAll('.imp-fila')].map((f) => f.innerText.replace(/\s+/g, ' ')),
  };
};

const browser = await chromium.launch({ ignoreDefaultArgs: ['--force-color-profile=srgb'] });
try {
  for (const p of [{ clave: '390', w: 390, h: 844, movil: true }, { clave: '1280', w: 1280, h: 800, movil: false }]) {
    const ctx = await browser.newContext({ viewport: { width: p.w, height: p.h }, deviceScaleFactor: p.movil ? 2 : 1, isMobile: p.movil, hasTouch: p.movil, serviceWorkers: 'block', locale: 'es-ES', timezoneId: 'Europe/Madrid' });
    await ctx.addCookies([{ name: 'pf_session', value: cookie, domain: 'yaqu.app', path: '/', secure: true, httpOnly: true }]);
    const page = await ctx.newPage();
    await page.route('**/*', async (route) => {
      const req = route.request(); const u = new URL(req.url());
      const imp = /^\/admin\/(products|providers)\/import\/(analizar|ejecutar)$/.exec(u.pathname);
      if (req.method() === 'POST' && u.hostname === 'yaqu.app' && imp) return contestar(route, imp[1], imp[2]);
      if (req.method() !== 'GET') { medida.abortadas.push(`${req.method()} ${u.pathname}`); return route.abort(); }
      if (u.hostname === 'yaqu.app' && /^\/dashboard\/?$/.test(u.pathname)) { // el índice, con el <script> de la rama
        return route.fulfill({ status: 200, contentType: 'text/html; charset=utf-8', body: fs.readFileSync(path.join(ARBOL, 'public/dashboard/index.html')) });
      }
      if (u.hostname === 'yaqu.app' && /^\/dashboard\/(js|css)\/[\w.-]+\.(js|css)$/.test(u.pathname)) {
        const f = path.join(ARBOL, 'public', u.pathname);
        if (fs.existsSync(f)) { medida.servidas++; return route.fulfill({ status: 200, contentType: TIPOS[path.extname(f)], body: fs.readFileSync(f) }); }
      }
      return route.continue();
    });
    const m = { errores: [] };
    medida.pasadas[p.clave] = m;
    page.on('pageerror', (e) => m.errores.push(String(e.message || e)));
    const foto = async (n, sel) => {
      if (sel) await page.locator(sel).first().scrollIntoViewIfNeeded();
      await page.waitForTimeout(250);
      await page.screenshot({ path: path.join(OUT, `${p.clave}-${n}.png`) });
    };
    const boton = async (vista, texto) => {
      await page.goto(`https://yaqu.app/dashboard/?v=${vista}#${vista}`, { waitUntil: 'networkidle' });
      const b = page.getByRole('button', { name: texto });
      await b.waitFor({ timeout: 20000 });
      m[`boton-${vista}`] = { caja: await b.boundingBox(), paginaDesborda: await page.evaluate(() => document.scrollingElement.scrollWidth > innerWidth),
        // La tarjeta recorta: un botón cortado no desborda la página. Se mide contra SU cabecera.
        dentroDeSuCabecera: await b.evaluate((e) => e.getBoundingClientRect().right <= e.closest('.data-card-header').getBoundingClientRect().right) };
      await foto(`0-${vista}`);
      await b.click();
      await page.waitForSelector('#imp-dropzone');
    };
    const elegir = async (f) => { await page.setInputFiles('#imp-fichero', f); await page.waitForSelector('.imp-rol', { timeout: 20000 }); await page.waitForTimeout(300); };
    const contestarPregunta = async (id, n) => { await page.locator(`#imp-q-${id} .segmented-option`).nth(n).click(); await page.waitForTimeout(400); };

    const quien = await (await ctx.request.get('https://yaqu.app/admin/merchant')).json();
    if (quien.id !== 46) throw new Error(`la sesión no es la de la 46 (es ${quien.id}): paro`);

    await boton('products', '⬆ Importar productos');
    m.elegir = await page.evaluate(leer); await foto('1-elegir');
    await elegir(TARIFA);
    m.pregunta = await page.evaluate(leer); await foto('2-pregunta-iva');
    await contestarPregunta('tipo', 0);
    m.tipoDeIva = await page.evaluate(leer); await foto('3-que-iva');
    await contestarPregunta('iva', 0);
    m.contestado = await page.evaluate(leer); await foto('4-recuento');
    await foto('5-columnas', '.imp-tabla-scroll');
    await page.locator('#imp-importar').scrollIntoViewIfNeeded(); await foto('6-fila-a-fila');
    await page.click('#imp-importar');
    await page.waitForSelector('#imp-recuento-final');
    m.final = await page.evaluate(() => document.querySelector('#imp-paso').innerText); await foto('7-final');
    await page.click('#imp-fin');

    await page.getByRole('button', { name: '⬆ Importar productos' }).click();
    await elegir(DUDOSA);
    m.dudoso = await page.evaluate(leer); await foto('8-punto');
    // Con el teclado: se elige con la flecha y el foco se queda en la pregunta.
    await page.locator('#imp-q-decimal input').first().focus();
    await page.keyboard.press('Space'); await page.waitForTimeout(400);
    m.dudosoTeclado = await page.evaluate(leer);
    await page.click('#imp-cerrar');

    await boton('providers', '⬆ Importar proveedores');
    await elegir(PROVEEDORES);
    m.proveedores = await page.evaluate(leer); await foto('9-proveedores');
    await ctx.close();
  }
} finally { await browser.close(); }
fs.writeFileSync(path.join(OUT, 'medida.json'), JSON.stringify(medida, null, 2));
const R = Object.entries(medida.pasadas).map(([k, m]) => ({ ancho: k, errores: m.errores.length, botones: ['products', 'providers'].map((v) => m[`boton-${v}`].dentroDeSuCabecera),
  desborda: ['elegir', 'pregunta', 'tipoDeIva', 'contestado', 'dudoso', 'proveedores'].some((x) => m[x].paginaDesborda || m[x].modalDesborda),
  recuentoConPregunta: m.pregunta.seVe['#imp-recuento'] || m.tipoDeIva.seVe['#imp-recuento'] || m.dudoso.seVe['#imp-recuento'],
  contrasteMinimo: Math.min(...['pregunta', 'tipoDeIva', 'contestado', 'dudoso'].flatMap((x) => m[x].preguntas.flatMap((q) => [q.contraste, ...q.respuestas.map((r) => r.contraste)]))),
  focoTrasTeclado: m.dudosoTeclado.foco, recuento: m.contestado.recuento }));
console.log(JSON.stringify({ abortadas: [...new Set(medida.abortadas)], servidas: medida.servidas, R }, null, 1));
