// tests/scrum2004b-toque-yaqu-erp.test.mjs — SCRUM-2004b
//
// QUÉ VIGILA: en /consultoria/, el enlace «YaQu ERP» (`a.erp-nombre`) recibe el toque en al menos
// `MINIMO_TACTIL` px de alto a 360, 390 y 1440. Medido en un navegador real, sobre la página de verdad
// y con el árbitro de la casa (`__areaDeToque`), no con la caja ni leyendo el CSS.
//
// DE DÓNDE NACE: a 390 daba 43,6 px. El enlace va EN LÍNEA dentro de un titular: su alto es la letra
// más el relleno, y la letra encoge con el ancho, así que quedaba corto justo en el móvil.
//
// El caso c) mide lo que NO puede cambiar: el relleno de un elemento en línea no mueve el titular. Se
// quita el relleno en la misma página y el <h2> tiene que medir lo mismo.
//
// Sin navegador se SALTA con su motivo, como `scrum1850-ficha-360-resto-44`.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import http from 'node:http';
import { fileURLToPath } from 'node:url';
import puppeteer from 'puppeteer-core';
import { resolverNavegador, lanzarNavegador } from '../scripts/_navegador.mjs';
import { FUENTE_MEDIDOR, INTERACTIVOS, MINIMO_TACTIL } from '../scripts/_medidor-de-toque.mjs';

const PUBLIC = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', 'public');
const ANCHOS = [360, 390, 1440];
const TIPOS = { '.html': 'text/html; charset=utf-8', '.css': 'text/css; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.woff2': 'font/woff2', '.svg': 'image/svg+xml' };
const navegador = resolverNavegador();

async function medir() {
  const srv = http.createServer((rq, res) => {
    let u = decodeURIComponent(rq.url.split('?')[0]);
    if (u.endsWith('/')) u += 'index.html';
    const d = path.join(PUBLIC, u);
    if (!d.startsWith(PUBLIC) || !fs.existsSync(d) || fs.statSync(d).isDirectory()) { res.writeHead(404); return res.end(); }
    res.writeHead(200, { 'Content-Type': TIPOS[path.extname(d)] || 'application/octet-stream' });
    return res.end(fs.readFileSync(d));
  });
  const puerto = await new Promise((ok) => srv.listen(0, '127.0.0.1', () => ok(srv.address().port)));
  let nav;
  try {
    nav = await lanzarNavegador(puppeteer, {});
    const filas = [];
    for (const ancho of ANCHOS) {
      const page = await nav.newPage();
      await page.emulateMediaFeatures([{ name: 'prefers-reduced-motion', value: 'reduce' }]);
      await page.setViewport({ width: ancho, height: 900 });
      await page.goto(`http://127.0.0.1:${puerto}/consultoria/`, { waitUntil: 'load' });
      await page.evaluate(() => document.fonts.ready.then(() => true));
      await page.evaluate(FUENTE_MEDIDOR);
      filas.push(await page.evaluate(async (sel, ancho) => {
        const enlaces = document.querySelectorAll('a.erp-nombre');
        const el = enlaces[0];
        const m = await window.__areaDeToque(el, sel, { scroll: true });
        const h2 = el && el.closest('h2');
        const alto = h2 && h2.getBoundingClientRect().height;
        if (el) el.style.paddingBlock = '0px';
        const altoSinRelleno = h2 && h2.getBoundingClientRect().height;
        return { ancho, cuantos: enlaces.length, tocable: m.tocable, error: m.error || null, alto, altoSinRelleno };
      }, INTERACTIVOS, ancho));
      await page.close();
    }
    return filas;
  } finally {
    if (nav) await nav.close();
    srv.close();
  }
}

test('SCRUM-2004b · «YaQu ERP» recibe el toque en 44 px o más', { skip: navegador.ok ? false : `sin navegador: ${navegador.motivo}` }, async (t) => {
  const filas = await medir();
  for (const f of filas) t.diagnostic(JSON.stringify(f));

  await t.test('a) suelo: hay un enlace y el árbitro lo alcanza en los tres anchos', () => {
    assert.equal(filas.length, ANCHOS.length);
    for (const f of filas) {
      assert.equal(f.cuantos, 1, `CIEGO a ${f.ancho}: ${f.cuantos} enlaces .erp-nombre`);
      assert.equal(f.error, null, `CIEGO a ${f.ancho}: ${f.error}`);
    }
  });

  await t.test('b) el toque llega al mínimo en los tres anchos', () => {
    const cortos = filas.filter((f) => !(f.tocable >= MINIMO_TACTIL)).map((f) => `${f.ancho}: ${f.tocable}`);
    assert.deepEqual(cortos, [], `por debajo de ${MINIMO_TACTIL} px`);
  });

  await t.test('c) el relleno del enlace no mueve el titular', () => {
    for (const f of filas) assert.equal(f.alto, f.altoSinRelleno, `a ${f.ancho} el titular cambia de alto`);
  });
});
