// SCRUM-2185b · La pantalla en un navegador, a 390 y a 1280. Sin red ni base: las respuestas las calculan las
// funciones reales del servidor sobre un catálogo sintético.
// Uso (desde la raíz, con dist compilado): node docs/master/evidencias/SCRUM-2185b/capturas.mjs <carpeta de salida>
import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { createRequire } from 'node:module';
const RAIZ = process.cwd();
const url = (r) => pathToFileURL(path.join(RAIZ, r)).href;
const { default: puppeteer } = await import(pathToFileURL(createRequire(path.join(RAIZ, 'package.json')).resolve('puppeteer-core')).href);
const { servirListas, abrirNavegador, abrirVista } = await import(url('scripts/_banco-lista.mjs'));
const D = 'dist/modules/system/domain/importadorCatalogo';
const { prepararImportacion } = await import(url(`${D}/peticion.js`));
const { fichaDeProductos } = await import(url(`${D}/productos.js`));
const { compararConCatalogo, fichaDeActualizacion } = await import(url(`${D}/compararPrecios.js`));
const DESTINO = process.argv[2];
if (!DESTINO) { console.log('NO SUPE MIRAR: falta la carpeta de salida'); process.exit(2); }

const TARIFA = ['Nombre;Precio;Referencia', 'Grifo monomando de lavabo con desagüe automático y latiguillos incluidos;9999,99;G-1',
  'Codo de cobre;12,00;C-1', 'Llave de paso;8,00;L-1', 'Válvula;3,00;V-1', 'Válvula grande;4,00;V-1', 'Sifón;15,00;S-1'].join('\n');
const CATALOGO = [
  { id: 1, name: 'Grifo monomando de lavabo con desagüe automático y latiguillos incluidos', sku: 'G-1', supplierRef: null, price: 9500.5, cost: 7200 },
  { id: 2, name: 'Codo cobre 22 mm', sku: 'C-1', supplierRef: null, price: 5, cost: null },
  { id: 3, name: 'Llave de paso', sku: 'L-1', supplierRef: null, price: 8, cost: 9 },
  { id: 4, name: 'Válvula', sku: 'V-1', supplierRef: null, price: 3, cost: 1 },
];
const fichero = Buffer.from(TARIFA, 'utf8').toString('base64');
const a = await prepararImportacion({ fichero }, fichaDeProductos, 'analizar');
const c = await prepararImportacion({ fichero }, fichaDeActualizacion, 'analizar', fichaDeProductos);
const compara = (precioEs) => ({ ok: true, huella: c.huella, hoja: c.plan.hoja, mapeo: c.plan.mapeo, ...compararConCatalogo(c.plan, CATALOGO, precioEs) });
const CASOS = { pregunta: compara(null), cobro: compara('venta'), pago: compara('coste') };
const ANALISIS = { ok: true, huella: a.huella, codificacion: a.tabla.codificacion, ...a.plan };
const HECHO = { ok: true, lote: 'l', actualizados: 1, noActualizados: [{ id: 2, motivo: 'cambio_entre_medias' }] };

const { browser } = await abrirNavegador(puppeteer);
fs.mkdirSync(DESTINO, { recursive: true });
const { srv, puerto } = await servirListas(path.join(RAIZ, 'public'), [{ ruta: '/productos', fnVista: 'renderProductsView', datos: 'function () { return []; }' }]);
let mal = 0;
for (const ancho of [390, 1280]) {
  const { page, errores } = await abrirVista(browser, puerto, '/productos', ancho, ancho === 390 ? 844 : 900);
  const mide = async (caso) => {
    await new Promise((r) => setTimeout(r, 300));
    const m = await page.evaluate(() => {
      const caja = document.querySelector('#imp-ya');
      caja.scrollIntoView({ block: 'start' });
      const modal = document.querySelector('.imp-modal .modal-body');
      const alto = (s) => { const n = [...caja.querySelectorAll(s)].find((x) => x.offsetParent); return n ? Math.round(n.getBoundingClientRect().height) : null; };
      return { desborda: Math.max(modal.scrollWidth - modal.clientWidth, caja.scrollWidth - caja.clientWidth),
        marca: alto('.imp-ya-fila .imp-ya-marca'), boton: alto('#imp-ya-actualizar, #imp-ya-deshacer, #imp-ya-si'), opcion: alto('.segmented-option') };
    });
    // En ordenador el botón de la casa mide 36: los 44 px son para el dedo.
    if (m.desborda > 0 || (ancho === 390 && [m.marca, m.boton].some((h) => h !== null && h < 44))) mal++;
    console.log(ancho, caso, JSON.stringify(m));
    await page.screenshot({ path: path.join(DESTINO, `${ancho}-${caso}.png`) });
  };
  await page.evaluate((datos) => {
    const antes = window.apiRequest;
    window.apiRequest = async (u, o) => {
      const s = String(u);
      const q = o && o.body ? JSON.parse(o.body) : {};
      if (s.endsWith('/analizar')) return datos.ANALISIS;
      if (s.endsWith('/comparar')) return datos.CASOS[q.precioEs === 'venta' ? 'cobro' : q.precioEs === 'coste' ? 'pago' : 'pregunta'];
      if (s.endsWith('/import/actualizar')) return datos.HECHO;
      return antes(u, o);
    };
    window.abrirImportadorCatalogo('productos', {});
    const dt = new DataTransfer();
    dt.items.add(new File([datos.TARIFA], 'tarifa.csv'));
    const i = document.querySelector('#imp-fichero');
    i.files = dt.files;
    i.dispatchEvent(new Event('change'));
  }, { ANALISIS, CASOS, HECHO, TARIFA });
  await page.waitForSelector('#imp-ya:not(.csv-oculto)', { timeout: 5000 });
  await mide('1-pregunta');
  for (const [n, v] of [['2-pago', 'coste'], ['3-cobro', 'venta']]) {
    await page.click(`#imp-ya-pregunta input[value="${v}"]`);
    await mide(n);
  }
  await page.click('#imp-ya-todos');
  await page.click('#imp-ya-actualizar');
  await page.waitForSelector('#imp-ya-deshacer');
  await mide('4-hecho');
  await page.click('#imp-ya-deshacer');
  await mide('5-deshacer');
  if (errores.length) { mal++; console.log('ERRORES', errores.slice(0, 2).join(' | ').slice(0, 300)); }
  await page.close();
}
srv.close();
await browser.close();
process.exit(mal ? 1 : 0);
