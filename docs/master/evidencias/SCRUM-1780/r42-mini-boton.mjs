// SCRUM-1780 · r42-mini · cotejo EN VIVO del botón «+ Nueva factura» (1780j, #3520) en https://yaqu.app,
// cuenta +qa, contra la ACEPTACIÓN del ticket: el botón junto a «+ Nuevo presupuesto» en el DETALLE del parte
// firmado y en la FILA de la lista de Partes; pulsarlo abre la confirmación EN LA PÁGINA y no emite.
// Uso: node r42-mini-boton.mjs <dirSalida> <parteBueno> <jobDelBueno> <parteSinValorar>
// Sólo mira. Toda petición no-GET a yaqu.app se INTERCEPTA y no sale a la red; se cuenta. «Emitir factura»
// NO se pulsa nunca (emitiría una F1: regla 29 y STOP de emisión real). La cookie se lee del fichero de
// `scripts/qa/sesion-panel.mjs` y no se imprime.
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import { pathToFileURL } from 'node:url';

const [salidaArg, bueno, jobBueno, sinValorar] = process.argv.slice(2);
const salida = path.resolve(salidaArg);
const raiz = path.resolve(path.dirname(new URL(import.meta.url).pathname.replace(/^\/([A-Z]:)/, '$1')), '../../../..');
const requiere = createRequire(path.join('D:/MILLONARIO/cobroFlash/cobroflash-backend', 'node_modules/'));
const puppeteer = requiere('puppeteer-core');
const { abrirNavegador } = await import(pathToFileURL(path.join(raiz, 'scripts/_banco-lista.mjs')).href);

const BASE = 'https://yaqu.app';
const cookie = fs.readFileSync('C:/Users/Admin/.yaqu-qa-sesion.txt', 'utf8').trim();
const [cNombre, ...cResto] = cookie.split('=');
fs.mkdirSync(salida, { recursive: true });
const espera = (ms) => new Promise((ok) => setTimeout(ok, ms));

const PREGUNTA = '¿Emitir la factura de este parte? Una factura emitida no se puede cambiar.';
const informe = [];
const { browser } = await abrirNavegador(puppeteer);
try {
  for (const [ancho, alto] of [[390, 844], [1280, 900]]) {
    const page = await browser.newPage();
    await page.setViewport({ width: ancho, height: alto });
    await page.setCookie({ name: cNombre, value: cResto.join('='), domain: 'yaqu.app', path: '/', secure: true, httpOnly: true });
    await page.setBypassServiceWorker(true);
    await page.setRequestInterception(true);
    const escrituras = [];
    page.on('request', (req) => {
      const u = new URL(req.url());
      if (u.origin === BASE && !['GET', 'HEAD', 'OPTIONS'].includes(req.method())) {
        escrituras.push(`${req.method()} ${u.pathname}`);
        return req.respond({ status: 200, contentType: 'application/json', body: '{}' });
      }
      return req.continue();
    });
    const errores = [];
    page.on('pageerror', (e) => errores.push(String(e.message || e)));
    await page.goto(`${BASE}/dashboard/`, { waitUntil: 'networkidle2', timeout: 60000 });
    const puerta = await page.evaluate(() => ({ rol: window.appUserRole, modo: window.appDocumentoSuelto }));

    const desborde = () => page.evaluate(() => {
      const d = document.documentElement;
      const fuera = [...document.querySelectorAll('[data-parte-salida-emision], [data-parte-salida-emision] *')]
        .filter((e) => e.offsetParent !== null)
        .map((e) => e.getBoundingClientRect())
        .filter((q) => q.right > window.innerWidth + 0.5 || q.left < -0.5).length;
      return { scrollW: d.scrollWidth, clientW: d.clientWidth, lateral: d.scrollWidth > d.clientWidth, piezasFuera: fuera };
    });
    const caja = (sel) => page.evaluate((s) => {
      const e = document.querySelector(s);
      if (!e || e.hidden || e.offsetParent === null) return null;
      const q = e.getBoundingClientRect();
      return { texto: e.textContent.trim(), w: Math.round(q.width), h: Math.round(q.height), x: Math.round(q.left), clase: e.className };
    }, sel);

    // El repo es PÚBLICO: antes de cada foto (y DESPUÉS de medir) se tapan los teléfonos de la ficha.
    const tapar = () => page.evaluate(() => {
      const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
      for (let n = walker.nextNode(); n; n = walker.nextNode()) n.nodeValue = n.nodeValue.replace(/\+?\d[\d\s]{7,}\d/g, (m) => '•'.repeat(m.length));
      document.querySelectorAll('a[href^="tel:"], a[href*="wa.me"]').forEach((a) => a.removeAttribute('href'));
    });

    // ── ① la FILA, en la lista de Partes del trabajo ──
    await page.evaluate((id) => window.renderAppView('jobs-detail', { jobId: Number(id) }), jobBueno);
    await page.waitForFunction(() => [...document.querySelectorAll('tr')].some((t) => /PT-\d{4}-\d{3}/.test(t.textContent)), { timeout: 30000 }).catch(() => {});
    // La fila vive en la pestaña «Partes» de la ficha del trabajo: se abre como la abre el profesional.
    const pestana = await page.evaluate(() => {
      const t = [...document.querySelectorAll('button, [role="tab"]')].find((x) => x.textContent.trim() === 'Partes' && x.offsetParent !== null);
      if (t) t.click();
      return !!t;
    });
    await espera(500);
    // Lo que la fila RECIBE del servidor: la ficha del trabajo lleva sus partes en `GET /admin/jobs/:id`.
    const recibido = await page.evaluate(async (j) => {
      const r = await fetch(`/admin/jobs/${j}`, { credentials: 'include' });
      const d = await r.json();
      const job = d.job || d;
      return { status: r.status, clavesDeCadaParte: [...new Set((job.partes || []).flatMap((p) => Object.keys(p)))] };
    }, jobBueno);
    const fila = await page.evaluate((id) => {
      const todas = [...document.querySelectorAll('tr')].filter((t) => /PT-\d{4}-\d{3}/.test(t.textContent));
      const suya = todas.find((t) => /firmado/i.test(t.textContent));
      const visibles = (t) => [...t.querySelectorAll('button')].filter((x) => !x.hidden && x.offsetParent !== null).map((x) => x.textContent.trim());
      return {
        filasDePartes: todas.length,
        filasVisibles: todas.filter((t) => t.offsetParent !== null).length,
        conBoton: todas.filter((t) => t.querySelector('[data-parte-emision]')).map((t) => t.textContent.match(/PT-\d{4}-\d{3}/)[0]),
        filaFirmada: suya ? { numero: suya.textContent.match(/PT-\d{4}-\d{3}/)[0], botones: visibles(suya) } : null,
        botonPorId: !!document.querySelector(`[data-parte-emision="${id}"]`),
      };
    }, bueno);
    fila.pestanaPartes = pestana;
    fila.recibido = recibido;
    const firmadaTr = await page.evaluateHandle(() => [...document.querySelectorAll('tr')].find((t) => /PT-\d{4}-\d{3}/.test(t.textContent) && /firmado/i.test(t.textContent)));
    if (firmadaTr && firmadaTr.asElement()) await firmadaTr.asElement().evaluate((t) => t.scrollIntoView({ block: 'center' }));
    const filaBoton = await caja(`[data-parte-emision="${bueno}"]`);
    await espera(300);
    await tapar(); await page.screenshot({ path: path.join(salida, `r42-fila-${ancho}.png`) });
    const filaDesborde = await desborde();

    // ── ② el DETALLE del parte firmado ──
    await page.evaluate((id) => window.renderAppView('parte-detail', { parteId: Number(id) }), bueno);
    await page.waitForSelector(`[data-parte-emision="${bueno}"]`, { timeout: 30000 }).catch(() => {});
    await espera(500);
    const orden = await page.evaluate((id) => {
      const b = document.querySelector(`[data-parte-emision="${id}"]`);
      const gemelo = [...document.querySelectorAll('button, a')].find((x) => x.textContent.trim() === '+ Nuevo presupuesto' && x.offsetParent !== null);
      return {
        gemelo: !!gemelo,
        detrasDelGemelo: !!(b && gemelo && (gemelo.compareDocumentPosition(b) & Node.DOCUMENT_POSITION_FOLLOWING)),
        gemeloCaja: gemelo ? (() => { const q = gemelo.getBoundingClientRect(); return { w: Math.round(q.width), h: Math.round(q.height) }; })() : null,
      };
    }, bueno);
    const detBoton = await caja(`[data-parte-emision="${bueno}"]`);
    if (detBoton) await page.evaluate((id) => document.querySelector(`[data-parte-emision="${id}"]`).scrollIntoView({ block: 'center' }), bueno);
    await espera(300);
    await tapar(); await page.screenshot({ path: path.join(salida, `r42-detalle-${ancho}.png`) });
    const detDesborde = await desborde();

    // ── ③ pulsar «+ Nueva factura»: confirmación en la página, 0 peticiones de escritura ──
    const escriturasAntes = escrituras.length;
    let confirmacion = null; let trasCancelar = null; let abiertaDesborde = null;
    if (detBoton) {
      await page.click(`[data-parte-emision="${bueno}"]`);
      await espera(500);
      confirmacion = await page.evaluate((id, PREGUNTA) => {
        const c = document.querySelector(`[data-parte-emision-confirmar="${id}"]`);
        const e = document.querySelector(`[data-parte-emision-emitir="${id}"]`);
        const k = document.querySelector(`[data-parte-emision-cancelar="${id}"]`);
        const m = (x) => { const q = x.getBoundingClientRect(); return { texto: x.textContent.trim(), w: Math.round(q.width), h: Math.round(q.height) }; };
        return {
          visible: !!c && !c.hidden && c.offsetParent !== null,
          pregunta: c ? c.querySelector('p')?.textContent.trim() : null,
          preguntaFirmada: !!c && c.querySelector('p')?.textContent.trim() === PREGUNTA,
          emitir: e ? m(e) : null,
          cancelar: k ? m(k) : null,
          botonOculto: document.querySelector(`[data-parte-emision="${id}"]`).hidden,
          vista: document.querySelector('#app-view, main')?.getAttribute('data-view') || null,
          url: location.pathname + location.hash,
        };
      }, bueno, PREGUNTA);
      await page.evaluate((id) => document.querySelector(`[data-parte-emision-confirmar="${id}"]`).scrollIntoView({ block: 'center' }), bueno);
      await espera(300);
      await tapar(); await page.screenshot({ path: path.join(salida, `r42-confirmar-${ancho}.png`) });
      abiertaDesborde = await desborde();
      await page.click(`[data-parte-emision-cancelar="${bueno}"]`);
      await espera(300);
      trasCancelar = await page.evaluate((id) => ({
        confirmacionOculta: document.querySelector(`[data-parte-emision-confirmar="${id}"]`).hidden,
        botonVisible: !document.querySelector(`[data-parte-emision="${id}"]`).hidden,
      }), bueno);
    }
    const escriturasDelClic = escrituras.slice(escriturasAntes);

    // ── control negativo: el parte firmado SIN VALORAR no lleva botón (puerta fail-closed) ──
    await page.evaluate((id) => window.renderAppView('parte-detail', { parteId: Number(id) }), sinValorar);
    await espera(2500);
    const negativo = await page.evaluate((id) => ({
      cargado: !!document.querySelector('[data-parte-salida-presupuesto], .parte-salida-presupuesto') || /PT-\d{4}-\d{3}/.test(document.body.textContent),
      boton: !!document.querySelector(`[data-parte-emision="${id}"]`),
    }), sinValorar);

    informe.push({
      ancho, puerta, fila, filaBoton, filaDesborde, orden, detBoton, detDesborde,
      confirmacion, abiertaDesborde, trasCancelar, escriturasDelClic, escrituras, negativo, errores,
    });
    await page.close();
  }
} finally {
  await browser.close();
}
fs.writeFileSync(path.join(salida, 'r42-mini.json'), JSON.stringify(informe, null, 2) + '\n');
console.log(JSON.stringify(informe, null, 2));
