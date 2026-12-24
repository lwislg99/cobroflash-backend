// scripts/capturas-vista-previa-apartados.mjs — SCRUM-2160 (S4)
//
// «ASÍ LO VERÁ EL CLIENTE» CON APARTADOS, ANTES (merge-base de la rama) Y DESPUÉS, a 390 (en su hoja) y a 1280.
//
// Uso: `node scripts/capturas-vista-previa-apartados.mjs`  →  `docs/master/evidencias/SCRUM-2160/`
//
// Datos inventados y servidor local; ningún envío. Mide el desborde lateral y el alto de lo que se toca para
// desplegar, y compara el HTML de un presupuesto SIN apartados: tiene que ser idéntico antes y después. CONTROL
// POSITIVO: en ANTES, el agrupado NO puede traer el desplegable; si lo trae, el instrumento no distingue (sale con 2).
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import puppeteer from 'puppeteer-core';
import { servirListas, abrirNavegador, abrirVista, arbolDePartida } from './_banco-lista.mjs';

const RAIZ = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const DESTINO = path.join(RAIZ, 'docs', 'master', 'evidencias', 'SCRUM-2160');
const MERCHANT = { id: 1, name: 'Fontanería de Ejemplo', defaultCurrency: 'EUR', country: 'ES', timezone: 'Europe/Madrid' };
const datos = `(function () { return function (ruta) {
  return /^\\/admin\\/merchant$/.test(ruta) ? ${JSON.stringify(MERCHANT)} : [];
}; })()`;

const SUELTA = { concept: 'Visita previa', qty: 1, price: 35, tax: 0.21 };
const DEL_BANO = [
  { concept: 'Plato de ducha de resina antideslizante con válvula y rejilla de acero', qty: 1, price: 320, tax: 0.21, dto: 15 },
  { concept: 'Mano de obra', qty: 2.5, price: 33.32, tax: 0.1 },
];
const DE_LA_COCINA = [{ concept: 'Grifo', qty: 3, price: 45.45, tax: 0.1 }, { concept: 'Encimera', qty: 1, price: 9999.99, tax: 0.21 }];
const bano = { concept: 'Baño', apartado: true, description: 'Reforma completa del baño' };
const cocina = { concept: 'Cocina', apartado: true };
const ESCENAS = {
  agrupado: [SUELTA, { ...bano, agrupado: true }, ...DEL_BANO, { ...cocina, agrupado: true }, ...DE_LA_COCINA],
  desglosado: [SUELTA, bano, ...DEL_BANO, cocina, ...DE_LA_COCINA],
  'sin-apartados': [SUELTA, ...DEL_BANO, ...DE_LA_COCINA],
};
const RUTAS = Object.entries(ESCENAS).map(([nombre, lines]) => ({
  ruta: `/${nombre}`, fnVista: 'renderQuotesView', modoEmision: 'fiscal', datos,
  args: JSON.stringify([{ name: 'Copia', currency: 'EUR', paymentTerms: 'FULL_UPFRONT', lines }]),
  api: (p) => (p === '/admin/merchant' ? MERCHANT : p === '/admin/customers' ? [] : null),
}));
const esperar = (ms) => new Promise((ok) => setTimeout(ok, ms));

fs.mkdirSync(DESTINO, { recursive: true });
const antes = arbolDePartida(RAIZ, 'antes-2160');
if (!antes.publico) { console.error('🔴 NO SUPE MIRAR: no resuelvo el merge-base de la rama'); process.exit(2); }
const { browser } = await abrirNavegador(puppeteer);
const filas = [];

async function escena(puerto, etiqueta, nombre, ancho, alto) {
  const contexto = await browser.createBrowserContext(); // el editor guarda borrador en localStorage
  try {
    const { page, errores } = await abrirVista(contexto, puerto, `/${nombre}`, ancho, alto);
    await page.waitForFunction("document.querySelectorAll('.quote-preview .preview-lines-table tbody tr').length > 1", { timeout: 8000 });
    const html = await page.evaluate("document.querySelector('.quote-preview').innerHTML");
    if (ancho < 1100) {
      await page.evaluate(`(() => {
        const b = [...document.querySelectorAll('.quote-ver-documento')].find((x) => x.checkVisibility()) || document.querySelector('.quote-ver-documento');
        b.click();
      })()`);
      await esperar(300);
    }
    // El primer apartado agrupado, desplegado con un clic de verdad; el segundo queda plegado.
    const resumen = await page.$('.quote-preview summary');
    if (resumen) { await resumen.evaluate((n) => n.scrollIntoView({ block: 'center' })); await resumen.click(); await esperar(150); }
    const m = await page.evaluate(`(() => {
      const caja = document.querySelector('.quote-preview');
      return {
        desborde: caja.scrollWidth - caja.clientWidth,
        desplegables: caja.querySelectorAll('details').length,
        abiertos: caja.querySelectorAll('details[open]').length,
        altoDelResumen: Math.min(...[...caja.querySelectorAll('summary')].map((s) => Math.round(s.getBoundingClientRect().height)), 999),
        filas: [...caja.querySelectorAll('.preview-lines-table tbody tr')].map((t) => t.innerText.replace(/\\s+/g, ' ').trim()),
      };
    })()`);
    if (nombre !== 'sin-apartados') {
      await page.evaluate("document.querySelector('.quote-preview .preview-lines-table').scrollIntoView({ block: 'start' })");
      await esperar(100);
      const objetivo = ancho < 1100 ? page : await page.$('.quote-preview');
      await objetivo.screenshot({ path: path.join(DESTINO, `${nombre}-${etiqueta}-${ancho}.png`) });
    }
    filas.push({ etiqueta, nombre, ancho, errores, html, ...m });
  } finally { await contexto.close(); }
}

try {
  for (const [etiqueta, publico] of [['antes', antes.publico], ['despues', path.join(RAIZ, 'public')]]) {
    const { srv, puerto } = await servirListas(publico, RUTAS);
    try {
      for (const [ancho, alto] of [[390, 844], [1280, 900]]) {
        for (const nombre of Object.keys(ESCENAS)) await escena(puerto, etiqueta, nombre, ancho, alto);
      }
    } finally { srv.close(); }
  }
} finally {
  await browser.close();
  antes.limpiar();
}
for (const { html, ...f } of filas) console.log(JSON.stringify(f));
const de = (etiqueta, nombre, ancho) => filas.find((f) => f.etiqueta === etiqueta && f.nombre === nombre && f.ancho === ancho);
const iguales = [390, 1280].every((a) => de('antes', 'sin-apartados', a).html === de('despues', 'sin-apartados', a).html);
const malas = filas.filter((f) => f.etiqueta === 'despues' && (f.desborde > 0 || f.altoDelResumen < 44
  || (f.nombre === 'agrupado' && (f.desplegables !== 2 || f.abiertos !== 1))));
const ciega = filas.some((f) => f.etiqueta === 'antes' && f.desplegables > 0);
console.log(`escenas: ${filas.length} de 12 · con defecto: ${malas.length} · sin apartados, mismo HTML antes y después: ${iguales}`);
if (ciega || filas.length !== 12) process.exitCode = 2;
else if (malas.length || !iguales) process.exitCode = 1;
