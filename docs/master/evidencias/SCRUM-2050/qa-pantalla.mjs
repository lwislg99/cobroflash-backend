// SCRUM-2050d (S2) · QA de la PANTALLA del importador en yaqu.app, tal cual está desplegada. SOLO cuenta +qa (46).
//
// A 1280 solo llega al recuento (no importa). A 390 SÍ se escribe: da de alta 2 productos y 1 proveedor SINTÉTICOS
// con el prefijo «[QA-2050]», por la pantalla. Cuenta las filas antes, tras la pasada de 1280 y al final.
// Deja sus ids donde los lee `destino-qa.mjs limpiar`, que borra el proveedor y desactiva los productos.
// Cerrojos: si la sesión no es la 46, PARA; y toda petición que no sea GET ni de importar se aborta y se apunta.
// La cookie no se imprime.  Uso: node qa-pantalla.mjs <carpeta de fotos>
import { createRequire } from 'node:module';
import fs from 'node:fs';
import path from 'node:path';

const require = createRequire('C:/Users/Admin/AppData/Local/npm-cache/_npx/e41f203b7505f1fb/node_modules/');
const { chromium } = require('playwright-core');
const OUT = process.argv[2];
if (!OUT) { console.error('uso: node qa-pantalla.mjs <carpeta>'); process.exit(3); }
fs.mkdirSync(OUT, { recursive: true });
const ESTADO = 'C:/Users/Admin/.yaqu-qa-2050-creados.json';
const cookie = fs.readFileSync('C:/Users/Admin/.yaqu-qa-sesion.txt', 'utf8').trim().replace(/^pf_session=/, '').split(';')[0];
const marca = Date.now().toString(36).toUpperCase();
const fichero = (name, filas) => ({ name, mimeType: 'text/csv', buffer: Buffer.from(filas.join('\n'), 'utf8') });
// Sin ningún importe con coma: con «12,10» en la columna, el servidor ya sabe que «1.234» son miles y no pregunta.
const PRODUCTOS = fichero('tarifa-qa.csv', [
  'Código;Producto;PVP;Coste',
  `QA-${marca}-1;[QA-2050] Grifo ${marca} (prueba);12;8`,
  `QA-${marca}-2;[QA-2050] Caldera ${marca} (prueba);1.234;900`,
  `QA-${marca}-3;[QA-2050] Sin precio ${marca} (prueba);;1`,
]);
const PROVEEDORES = fichero('proveedores-qa.csv', ['Proveedor;Email;Notas', `[QA-2050] Suministros ${marca} (prueba);qa2050d@example.com;Proveedor de prueba, no es real`]);

const browser = await chromium.launch();
try {
  const opciones = (ancho) => ({ viewport: { width: ancho, height: ancho === 390 ? 844 : 800 }, deviceScaleFactor: ancho === 390 ? 2 : 1, isMobile: ancho === 390, hasTouch: ancho === 390, serviceWorkers: 'block', locale: 'es-ES', timezoneId: 'Europe/Madrid' });
  const errores = []; const importar = []; const abortadas = [];
  const abrirContexto = async (ancho) => {
    const ctx = await browser.newContext({ ...opciones(ancho), serviceWorkers: 'block' });
    await ctx.addCookies([{ name: 'pf_session', value: cookie, domain: 'yaqu.app', path: '/', secure: true, httpOnly: true }]);
    return ctx;
  };
  const ctxMovil = await abrirContexto(390);
  const get = async (r) => { const x = await ctxMovil.request.get(`https://yaqu.app${r}`); if (x.status() !== 200) throw new Error(`NO PUDE MIRAR: ${r} → ${x.status()}`); return x.json(); };
  if ((await get('/admin/merchant')).id !== 46) throw new Error('la sesión no es la de la 46: paro');
  const listar = async () => ({ productos: (await get('/admin/products')).items, proveedores: (await get('/admin/providers')).items });
  const cuenta = (l) => `productos ${l.productos.length} · proveedores ${l.proveedores.length}`;
  const antes = await listar();
  console.log('antes:', cuenta(antes));

  const recorrer = async (ctx, ancho, escribe) => {
    const page = await ctx.newPage();
    page.on('pageerror', (e) => errores.push(`${ancho}: ${e.message || e}`));
    page.on('response', (r) => { if (/\/import\//.test(r.url())) importar.push(`${ancho} · ${r.headers().date} · ${r.request().method()} ${new URL(r.url()).pathname} → ${r.status()}`); });
    const permitida = escribe ? /^\/admin\/(products|providers)\/import\/(analizar|ejecutar)$/ : /^\/admin\/(products|providers)\/import\/analizar$/;
    await page.route('**/*', (route) => {
      const r = route.request(); const u = new URL(r.url());
      if (r.method() === 'GET' || (u.hostname === 'yaqu.app' && permitida.test(u.pathname))) return route.continue();
      abortadas.push(`${r.method()} ${u.pathname}`); return route.abort();
    });
    const seVe = (s) => page.locator(s).isVisible();
    // La foto y, con ella, lo que el ojo no mide: si algo se sale a lo ancho y qué controles bajan de 44 px.
    const foto = async (n) => {
      await page.screenshot({ path: path.join(OUT, `qa-${ancho}-${n}.png`) });
      const m = await page.evaluate(() => {
        const modal = document.querySelector('.imp-modal'); const c = modal.getBoundingClientRect();
        const controles = [...modal.querySelectorAll('button, select, label.segmented-option')].filter((e) => e.getClientRects().length);
        const bajos = controles.map((e) => [e.id || e.className, Math.round(e.getBoundingClientRect().height * 10) / 10]).filter((x) => x[1] < 44);
        return { pagina: document.documentElement.scrollWidth - innerWidth, modal: [Math.round(c.left), Math.round(c.right)], controles: controles.length, bajos };
      });
      console.log(`  [${ancho} · ${n}] desborde de página ${m.pagina} px · modal x ${m.modal.join('–')} · controles ${m.controles} · de menos de 44 px: ${JSON.stringify(m.bajos)}`);
    };
    const abrir = async (vista, texto, f) => {
      await page.goto(`https://yaqu.app/dashboard/?v=${vista}#${vista}`, { waitUntil: 'networkidle' });
      await page.getByRole('button', { name: texto }).click();
      await page.setInputFiles('#imp-fichero', f);
      await page.waitForSelector('.imp-rol', { timeout: 20000 });
    };
    const preguntas = () => page.locator('.imp-pregunta legend').allTextContents();
    // Contestar y esperar a que la pantalla enseñe lo siguiente, no un tiempo fijo.
    const contestar = async (id, n, espera) => {
      await page.locator(`#imp-q-${id} .segmented-option`).nth(n).click();
      await page.waitForSelector(espera, { state: 'visible', timeout: 20000 });
    };
    const importarYCerrar = async (n) => {
      await page.click('#imp-importar'); await page.waitForSelector('#imp-recuento-final');
      console.log(`${ancho} · final:`, (await page.locator('#imp-paso').innerText()).replace(/\s+/g, ' ')); await foto(n);
    };

    await abrir('products', '⬆ Importar productos', PRODUCTOS);
    console.log(`${ancho} · preguntas al abrir:`, await preguntas(), '· recuento a la vista:', await seVe('#imp-recuento'), '· botón:', await seVe('#imp-importar'));
    await foto('1-pregunta');
    await contestar('tipo', 0, '#imp-q-iva .segmented-option'); // «Sí, con IVA»
    console.log(`${ancho} · tras «Sí, con IVA»:`, await preguntas(), '· recuento a la vista:', await seVe('#imp-recuento'));
    await contestar('iva', 0, '#imp-q-decimal .segmented-option'); // 21 %
    console.log(`${ancho} · tras «21 %»:`, await preguntas(), '· recuento a la vista:', await seVe('#imp-recuento'));
    await contestar('decimal', 0, '#imp-importar:not([disabled])'); // el punto separa miles
    console.log(`${ancho} · recuento:`, await page.locator('#imp-recuento').textContent(), '· botón:', await page.locator('#imp-importar').textContent());
    await foto('2-recuento');
    if (escribe) await importarYCerrar('3-final');

    await abrir('providers', '⬆ Importar proveedores', PROVEEDORES);
    await page.waitForSelector('#imp-importar:not([disabled])', { state: 'visible' });
    console.log(`${ancho} · proveedores:`, await page.locator('#imp-recuento').textContent(), '· botón:', await page.locator('#imp-importar').textContent());
    await foto('4-proveedores');
    if (escribe) await importarYCerrar('5-proveedores-final');
  };

  await recorrer(await abrirContexto(1280), 1280, false);
  console.log('tras la pasada de 1280, que no importa:', cuenta(await listar()));
  await recorrer(ctxMovil, 390, true);

  const despues = await listar();
  console.log('después:', cuenta(despues));
  const nuevos = (que) => despues[que].filter((x) => !antes[que].some((y) => y.id === x.id) && String(x.name).startsWith('[QA-2050]') && x.name.includes(marca));
  const [p, v] = [nuevos('productos'), nuevos('proveedores')];
  fs.writeFileSync(ESTADO, JSON.stringify({ productos: p.map((x) => x.id), proveedores: v.map((x) => x.id) }));
  for (const x of p) console.log(`producto #${x.id} «${x.name}» precio ${x.price} coste ${x.cost} ref ${x.sku}`);
  for (const x of v) console.log(`proveedor #${x.id} «${x.name}»`);
  console.log(importar.join('\n')); console.log('errores de página:', errores.length, '· abortadas:', [...new Set(abortadas)]);
} finally { await browser.close(); }
