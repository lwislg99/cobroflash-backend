// scripts/capturas-recuadro-del-concepto.mjs — SCRUM-2164 (S4)
//
// EL RECUADRO DEL CONCEPTO («Sin resultados», «Buscando…», los productos) AL SALIR DEL CAMPO, ANTES
// (merge-base de la rama) Y DESPUÉS, a 390 y 1280, en el presupuesto y en «Nueva factura».
//
// Uso: `node scripts/capturas-recuadro-del-concepto.mjs`  →  `docs/master/evidencias/SCRUM-2164/`
//
// Datos inventados y servidor local. Escribe un concepto que no está en el catálogo, sale con el tabulador y
// mira 1,2 s después si queda algún recuadro a la vista. La búsqueda contesta ANTES de salir (0 ms, y se sale con
// el recuadro ya pintado) y DESPUÉS (400 ms, y se sale al momento). Además, en DESPUÉS, elige un producto con el
// ratón, con el dedo y con el teclado. CONTROL POSITIVO: en ANTES, con la respuesta tarde, el recuadro TIENE que
// quedarse abierto; si no, el instrumento no distingue y sale con 2. Sale con 1 si en DESPUÉS algo falla.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import puppeteer from 'puppeteer-core';
import { servirListas, abrirNavegador, abrirVista, arbolDePartida } from './_banco-lista.mjs';

const RAIZ = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const DESTINO = path.join(RAIZ, 'docs', 'master', 'evidencias', 'SCRUM-2164');
const MERCHANT = { id: 1, name: 'Fontanería de Ejemplo', defaultCurrency: 'EUR', country: 'ES', timezone: 'Europe/Madrid' };
const CLIENTES = [{ id: 7, name: 'Comunidad de Ejemplo', phone: '34000000001', email: 'comunidad@example.com' }];
const api = (p) => (p === '/admin/merchant' ? MERCHANT : p === '/admin/customers' ? CLIENTES : null);
const datos = `(function () { return function (ruta) {
  if (/^\\/admin\\/merchant$/.test(ruta)) return ${JSON.stringify(MERCHANT)};
  if (/^\\/admin\\/customers/.test(ruta)) return ${JSON.stringify(CLIENTES)};
  return [];
}; })()`;
const RUTAS = [
  { ruta: '/presupuesto', fnVista: 'renderQuotesView', modoEmision: 'fiscal', args: '[]', datos, api },
  { ruta: '/factura', fnVista: 'renderDocumentoSueltoView', modoEmision: 'fiscal', args: '[]', datos },
];
const PRODUCTO = { id: 5, name: 'Grifo de ejemplo', price: 45, vat: 0.21, cost: null, description: null };
const CONCEPTO = '.quote-line .quote-line__concept input';
const CANTIDAD = '.quote-line .quote-line__qty input';
const ABIERTOS = "[...document.querySelectorAll('.pf-autocomplete')].filter((b) => b.style.display === 'block')";
const esperar = (ms) => new Promise((ok) => setTimeout(ok, ms));

/** El editor va por pasos: elige el cliente y sigue hasta que el concepto se vea. La búsqueda tarda `ms`. */
async function hastaLaLinea(page, ms) {
  await page.evaluate(`(() => {
    const real = window.fetch;
    window.__busquedas = 0;
    window.fetch = (u, o) => {
      if (!/\\/products\\/autocomplete/.test(String(u))) return real(u, o);
      window.__busquedas += 1;
      const q = new URL(String(u), location.href).searchParams.get('q');
      const items = /grifo/i.test(q) ? [${JSON.stringify(PRODUCTO)}] : [];
      return new Promise((ok) => setTimeout(() => ok(new Response(JSON.stringify({ ok: true, items }))), ${ms}));
    };
  })()`);
  for (let i = 0; i < 4; i += 1) {
    const listo = await page.evaluate(`(() => {
      const ve = (n) => !!n && n.checkVisibility({ checkVisibilityCSS: true });
      if (ve(document.querySelector('${CONCEPTO}'))) return true;
      const cliente = [...document.querySelectorAll('.quote-clientes button')].find((b) => ve(b) && /Comunidad/.test(b.textContent));
      if (cliente) cliente.click();
      const seguir = [...document.querySelectorAll('button')].find((b) => ve(b) && !b.disabled && b.textContent.trim() === 'Continuar');
      if (seguir) seguir.click();
      return false;
    })()`);
    if (listo) return true;
    await esperar(150);
  }
  return false;
}
const mirar = (page) => page.evaluate(`(() => {
  const abiertos = ${ABIERTOS};
  return { abiertos: abiertos.map((b) => b.textContent.trim()), foco: !!document.activeElement.closest('.quote-line__concept'),
    concepto: document.querySelector('${CONCEPTO}').value, precio: document.querySelector('.quote-line__price input')?.value ?? null, busquedas: window.__busquedas };
})()`);

fs.mkdirSync(DESTINO, { recursive: true });
const antes = arbolDePartida(RAIZ, 'antes-2164');
if (!antes.publico) { console.error('🔴 NO SUPE MIRAR: no resuelvo el merge-base de la rama'); process.exit(2); }
const { browser } = await abrirNavegador(puppeteer);
const filas = [];

/** Cada escena en su contexto: el editor guarda un borrador en localStorage y se colaba en la siguiente. */
async function abrir(puerto, ruta, ancho, alto) {
  const contexto = await browser.createBrowserContext();
  const { page } = await abrirVista(contexto, puerto, ruta, ancho, alto);
  await (await page.createCDPSession()).send('Emulation.setFocusEmulationEnabled', { enabled: true }); // van varias a la vez
  return { page, contexto };
}

async function salir(puerto, etiqueta, ruta, ancho, alto, contesta) {
  const { page, contexto } = await abrir(puerto, ruta, ancho, alto);
  try {
    if (!(await hastaLaLinea(page, contesta === 'tarde' ? 400 : 0))) return filas.push({ etiqueta, ruta, ancho, contesta, ciega: 'no llego al concepto' });
    await page.click(CONCEPTO);
    await page.type(CONCEPTO, 'Concepto inventado zz');
    let pintado = null;
    if (contesta === 'pronto') pintado = await page.waitForFunction(`${ABIERTOS}.some((b) => /Sin resultados/.test(b.textContent))`, { timeout: 4000 }).then(() => true, () => false);
    else await esperar(200); // la búsqueda ya ha salido y aún no ha contestado
    await page.keyboard.press('Tab');
    await esperar(1200);
    const m = await mirar(page);
    if (contesta === 'tarde') {
      await page.evaluate(`document.querySelector('${CANTIDAD}').scrollIntoView({ block: 'center', behavior: 'instant' })`);
      await esperar(150);
      await page.screenshot({ path: path.join(DESTINO, `${ruta.slice(1)}-${etiqueta}-${ancho}.png`) });
    }
    const ciega = pintado === false ? 'no llegó a pintar «Sin resultados»' : m.foco ? 'el foco no salió del concepto' : !m.busquedas ? 'no buscó' : null;
    filas.push({ etiqueta, ruta, ancho, contesta, ciega, ...m });
  } finally { await contexto.close(); }
}

async function elegir(puerto, ruta, ancho, alto, como) {
  const { page, contexto } = await abrir(puerto, ruta, ancho, alto);
  try {
    if (como === 'dedo') await page.setViewport({ width: ancho, height: alto, hasTouch: true, isMobile: true });
    if (!(await hastaLaLinea(page, 30))) return filas.push({ etiqueta: 'despues', ruta, ancho, elegir: como, ciega: 'no llego al concepto' });
    await page.click(CONCEPTO);
    await page.type(CONCEPTO, 'grifo');
    const sale = await page.waitForFunction(`${ABIERTOS}.some((b) => /Grifo de ejemplo/.test(b.textContent))`, { timeout: 4000 }).then(() => true, () => false);
    if (!sale) return filas.push({ etiqueta: 'despues', ruta, ancho, elegir: como, ciega: 'el producto no sale en el recuadro' });
    if (como === 'teclado') { await page.keyboard.press('ArrowDown'); await page.keyboard.press('Enter'); } else {
      const c = await page.evaluate(`(() => { const r = ${ABIERTOS}[0].firstElementChild.getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 2]; })()`);
      if (como === 'dedo') await page.touchscreen.tap(...c); else await page.mouse.click(...c);
    }
    await esperar(700);
    filas.push({ etiqueta: 'despues', ruta, ancho, elegir: como, ciega: null, ...(await mirar(page)) });
  } finally { await contexto.close(); }
}

try {
  for (const [etiqueta, publico] of [['antes', antes.publico], ['despues', path.join(RAIZ, 'public')]]) {
    const { srv, puerto } = await servirListas(publico, RUTAS);
    const cola = [];
    try {
      for (const [ancho, alto] of [[390, 844], [1280, 900]]) {
        for (const { ruta } of RUTAS) {
          for (const contesta of ['pronto', 'tarde']) cola.push(() => salir(puerto, etiqueta, ruta, ancho, alto, contesta));
          if (etiqueta === 'despues') for (const como of ancho === 390 ? ['dedo', 'teclado'] : ['raton', 'teclado']) cola.push(() => elegir(puerto, ruta, ancho, alto, como));
        }
      }
      // De tres en tres: en fila tardaba más de dos minutos.
      await Promise.all([1, 2, 3].map(async () => { while (cola.length) await cola.shift()(); }));
    } finally { srv.close(); }
  }
} finally {
  await browser.close();
  antes.limpiar();
}
for (const f of filas) console.log(JSON.stringify(f));
const ESPERADAS = 24;
const malas = filas.filter((f) => f.etiqueta === 'despues' && !f.ciega && (f.abiertos.length || (f.elegir && (f.concepto !== PRODUCTO.name || Number(String(f.precio).replace(',', '.')) !== PRODUCTO.price))));
const sinDistinguir = filas.filter((f) => f.etiqueta === 'antes' && f.contesta === 'tarde' && !f.ciega && !f.abiertos.length);
const ciegas = filas.filter((f) => f.ciega);
console.log(`escenas: ${filas.length} de ${ESPERADAS} · después con defecto: ${malas.length} · ciegas: ${ciegas.length} · «antes» sin el defecto (debe ser 0): ${sinDistinguir.length}`);
if (malas.length) process.exitCode = 1;
else if (ciegas.length || sinDistinguir.length || filas.length !== ESPERADAS) process.exitCode = 2;
