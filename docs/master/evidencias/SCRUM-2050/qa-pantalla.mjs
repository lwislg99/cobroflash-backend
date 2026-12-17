// SCRUM-2050d (S2) · QA de la PANTALLA del importador en yaqu.app, tal cual está desplegada. SOLO cuenta +qa (46).
//
// Aquí SÍ se escribe: da de alta 2 productos y 1 proveedor SINTÉTICOS con el prefijo «[QA-2050]», por la pantalla.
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
const PRODUCTOS = fichero('tarifa-qa.csv', [
  'Código;Producto;PVP;Coste',
  `QA-${marca}-1;[QA-2050] Grifo ${marca} (prueba);12,10;8,00`,
  `QA-${marca}-2;[QA-2050] Caldera ${marca} (prueba);1.234;900,00`,
  `QA-${marca}-3;[QA-2050] Sin precio ${marca} (prueba);;1,00`,
]);
const PROVEEDORES = fichero('proveedores-qa.csv', ['Proveedor;Email;Notas', `[QA-2050] Suministros ${marca} (prueba);qa2050d@example.com;Proveedor de prueba, no es real`]);

const browser = await chromium.launch();
try {
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, serviceWorkers: 'block', locale: 'es-ES', timezoneId: 'Europe/Madrid' });
  await ctx.addCookies([{ name: 'pf_session', value: cookie, domain: 'yaqu.app', path: '/', secure: true, httpOnly: true }]);
  const get = async (r) => { const x = await ctx.request.get(`https://yaqu.app${r}`); if (x.status() !== 200) throw new Error(`NO PUDE MIRAR: ${r} → ${x.status()}`); return x.json(); };
  if ((await get('/admin/merchant')).id !== 46) throw new Error('la sesión no es la de la 46: paro');
  const listar = async () => ({ productos: (await get('/admin/products')).items, proveedores: (await get('/admin/providers')).items });
  const antes = await listar();

  const page = await ctx.newPage();
  const errores = []; const importar = []; const abortadas = [];
  page.on('pageerror', (e) => errores.push(String(e.message || e)));
  page.on('response', (r) => { if (/\/import\//.test(r.url())) importar.push(`${r.headers().date} · ${r.request().method()} ${new URL(r.url()).pathname} → ${r.status()}`); });
  await page.route('**/*', (route) => {
    const r = route.request(); const u = new URL(r.url());
    if (r.method() === 'GET' || (u.hostname === 'yaqu.app' && /^\/admin\/(products|providers)\/import\/(analizar|ejecutar)$/.test(u.pathname))) return route.continue();
    abortadas.push(`${r.method()} ${u.pathname}`); return route.abort();
  });
  const foto = (n) => page.screenshot({ path: path.join(OUT, `qa-${n}.png`) });
  const seVe = (s) => page.locator(s).isVisible();
  const abrir = async (vista, texto, f) => {
    await page.goto(`https://yaqu.app/dashboard/?v=${vista}#${vista}`, { waitUntil: 'networkidle' });
    await page.getByRole('button', { name: texto }).click();
    await page.setInputFiles('#imp-fichero', f);
    await page.waitForSelector('.imp-rol', { timeout: 20000 });
  };
  const preguntas = () => page.locator('.imp-pregunta legend').allTextContents();
  // Espera la respuesta del servidor a ESTA contestación, no un tiempo fijo.
  const contestar = async (id, n) => {
    const [r] = await Promise.all([page.waitForResponse((x) => /\/import\/analizar$/.test(x.url())).catch(() => null), page.locator(`#imp-q-${id} .segmented-option`).nth(n).click()]);
    if (r) await page.waitForTimeout(200);
  };

  await abrir('products', '⬆ Importar productos', PRODUCTOS);
  console.log('preguntas al abrir:', await preguntas(), '· recuento a la vista:', await seVe('#imp-recuento'), '· botón:', await seVe('#imp-importar'));
  await foto('1-pregunta');
  await contestar('tipo', 0); // «Sí, con IVA»
  console.log('tras «Sí, con IVA»:', await preguntas(), '· recuento a la vista:', await seVe('#imp-recuento'));
  await page.locator('#imp-q-iva .segmented-option').nth(0).click(); // 21 %
  await page.waitForSelector('#imp-q-decimal'); // «1.234»
  console.log('tras «21 %»:', await preguntas(), '· recuento a la vista:', await seVe('#imp-recuento'));
  await contestar('decimal', 0); // el punto separa miles
  await page.waitForSelector('#imp-recuento', { state: 'visible' });
  console.log('recuento:', await page.locator('#imp-recuento').textContent()); await foto('2-recuento');
  await page.click('#imp-importar'); await page.waitForSelector('#imp-recuento-final');
  console.log('final:', (await page.locator('#imp-paso').innerText()).replace(/\s+/g, ' ')); await foto('3-final');

  await abrir('providers', '⬆ Importar proveedores', PROVEEDORES);
  await page.waitForSelector('#imp-recuento', { state: 'visible' });
  console.log('proveedores:', await page.locator('#imp-recuento').textContent());
  await page.click('#imp-importar'); await page.waitForSelector('#imp-recuento-final');
  console.log('final:', (await page.locator('#imp-paso').innerText()).replace(/\s+/g, ' ')); await foto('4-proveedores');

  const despues = await listar();
  const nuevos = (que) => despues[que].filter((x) => !antes[que].some((y) => y.id === x.id) && String(x.name).startsWith('[QA-2050]') && x.name.includes(marca));
  const [p, v] = [nuevos('productos'), nuevos('proveedores')];
  fs.writeFileSync(ESTADO, JSON.stringify({ productos: p.map((x) => x.id), proveedores: v.map((x) => x.id) }));
  for (const x of p) console.log(`producto #${x.id} «${x.name}» precio ${x.price} coste ${x.cost} ref ${x.sku}`);
  for (const x of v) console.log(`proveedor #${x.id} «${x.name}»`);
  console.log(importar.join('\n')); console.log('errores de página:', errores.length, '· abortadas:', [...new Set(abortadas)]);
} finally { await browser.close(); }
