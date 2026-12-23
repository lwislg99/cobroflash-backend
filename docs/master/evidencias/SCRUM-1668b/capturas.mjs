// SCRUM-1668b · los totales de la página de firma, antes (sin la línea) y después, a 390 y 1280.
// Uso, desde la raíz y con dist/ hecho: node docs/master/evidencias/SCRUM-1668b/capturas.mjs
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import puppeteer from 'puppeteer-core';
import { abrirNavegador } from '../../../../scripts/_banco-lista.mjs';
import { renderLineasAlbaran } from '../../../../dist/modules/jobs/app/routes/albaranPublicVista.js';
import { ALBARAN_FIRMA_CSS } from '../../../../dist/modules/jobs/app/routes/albaranFirmaEstilo.js';

const OUT = path.dirname(fileURLToPath(import.meta.url));
const l = (concepto, cantidad, precioUnitario, tipoIva) => ({ concepto, cantidad, unidad: 'ud', precioUnitario, tipoIva });
const CASOS = {
  'un-tipo': [l('Cambio de cuadro eléctrico', 2, 100.15, 21)],
  'varios-tipos': [l('Mano de obra', 1, 9999.99, 21), l('Reforma de baño', 1, 100, 10)],
};
const r = await abrirNavegador(puppeteer);
const browser = r.browser ?? r;
const malos = [];
for (const ancho of [390, 1280]) {
  const page = await browser.newPage();
  await page.setViewport({ width: ancho, height: 700 });
  for (const [caso, lineas] of Object.entries(CASOS)) {
    const html = renderLineasAlbaran(lineas, 'VALORADO');
    for (const [cuando, cuerpo] of [['antes', html.replace(/<p class="iva">.*?<\/p>/g, '')], ['despues', html]]) {
      await page.setContent(`<!doctype html><html lang="es"><meta charset="utf-8"><style>${ALBARAN_FIRMA_CSS}</style><body><div class="card">${cuerpo}</div></body></html>`);
      const m = await page.evaluate(() => ({ desborde: document.documentElement.scrollWidth > innerWidth, textos: [...document.querySelectorAll('.totales p')].map((p) => p.textContent) }));
      if (m.desborde) malos.push(`${caso}-${cuando}-${ancho}`);
      console.log(ancho, caso, cuando, m.textos.slice(0, -1).join(' | '));
      await page.screenshot({ path: path.join(OUT, `${caso}-${cuando}-${ancho}.png`), fullPage: true });
    }
  }
}
await browser.close();
console.log('desbordes:', malos.length, malos.join(', '));
process.exit(malos.length ? 1 : 0);
