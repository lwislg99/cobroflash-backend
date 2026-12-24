// tests/scrum2160c-total-siempre-a-la-vista.test.mjs — SCRUM-2160c
//
// «ASÍ LO VERÁ EL CLIENTE» DEJABA FUERA EL TOTAL, Y SIN AVISAR.
//
// La caja tiene un tope de alto y desplazamiento propio. Con dos líneas en un teléfono, o con un apartado
// desplegado, «Total presupuesto» quedaba por debajo del borde: había que adivinar que ahí se desliza.
// Ahora los totales se quedan pegados al fondo de la caja.
//
// Se mide en NAVEGADOR, con el panel real y un servidor de pega: el alto y el recorte no existen en el banco
// de vistas. `CAPTURAS_2160C=<carpeta>` guarda además una captura por caso.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import puppeteer from 'puppeteer-core';
import { resolverNavegador, lanzarNavegador } from '../scripts/_navegador.mjs';

const RAIZ = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const PUBLIC = path.join(RAIZ, 'public');

export const MUTACIONES_QUE_ME_TUMBAN = [
  {
    fichero: 'public/dashboard/css/styles.css',
    de: '.preview-totals-block { position: sticky;',
    a: '.preview-totals-block { position: static;',
    cae: 'SCRUM-2160c · 🔴 «Total presupuesto» se ve sin deslizar la caja: 360, 390 y 1280; dos líneas y un apartado desplegado',
  },
];

const TIPOS = { '.css': 'text/css', '.js': 'application/javascript', '.svg': 'image/svg+xml', '.woff2': 'font/woff2' };
const linea = (concept, price) => ({ concept, qty: 1, price, tax: 0.21 });
const CASOS = {
  'dos-lineas': [linea('Cambio de grifo de la cocina con material incluido', 85), linea('Revisión de la caldera y purga de los radiadores', 120)],
  'apartado-desplegado': [
    { concept: 'Baño', apartado: true, agrupado: true, description: 'Reforma completa del baño' },
    ...['Plato de ducha', 'Mampara', 'Alicatado', 'Grifería', 'Mano de obra', 'Retirada de escombros'].map((c, i) => linea(c, 100 + i * 45)),
  ],
};
const PANTALLAS = [[360, 640], [390, 844], [1280, 800]];

const navegador = resolverNavegador();
test('SCRUM-2160c · 🔴 «Total presupuesto» se ve sin deslizar la caja: 360, 390 y 1280; dos líneas y un apartado desplegado', { skip: !navegador.ok && `sin navegador donde medir (resolverNavegador): ${navegador.motivo}` }, async (t) => {
  const srv = http.createServer((req, res) => {
    const json = (o) => { res.writeHead(200, { 'content-type': 'application/json' }); res.end(JSON.stringify(o)); };
    const u = req.url.split('?')[0];
    if (u === '/admin/me') return json({ id: 1, email: 'demo@yaqu.app', name: 'Ejemplo', plan: 'pro', role: 'admin', onboardingCompleted: true, subscriptionStatus: 'active', modoEmision: 'fiscal' });
    if (u === '/admin/merchant') return json({ id: 1, name: 'Ejemplo', defaultCurrency: 'EUR', country: 'ES', clausulasPresupuesto: [] });
    if (u === '/admin/customers') return json([]);
    if (u.startsWith('/admin/')) return json({ items: [], rows: [], data: [], members: [] });
    const f = path.join(PUBLIC, u.replace(/^\//, ''));
    if (!f.startsWith(PUBLIC) || !fs.existsSync(f) || !fs.statSync(f).isFile()) { res.writeHead(404); return res.end('no'); }
    res.writeHead(200, { 'content-type': TIPOS[path.extname(f)] || 'text/html; charset=utf-8' });
    return res.end(fs.readFileSync(f));
  });
  const puerto = await new Promise((ok) => srv.listen(0, '127.0.0.1', () => ok(srv.address().port)));
  const nav = await lanzarNavegador(puppeteer, {});
  const fallos = [];
  try {
    // Una página por ancho, las tres a la vez, y nada de fuera de este servidor: no hace falta y es lo que tarda.
    await Promise.all(PANTALLAS.map(async ([ancho, alto]) => {
      const pag = await nav.newPage();
      await pag.setBypassServiceWorker(true);
      await pag.setViewport({ width: ancho, height: alto });
      await pag.setRequestInterception(true);
      pag.on('request', (r) => (/^(http:\/\/127\.0\.0\.1:|data:|blob:)/.test(r.url()) ? r.continue() : r.abort()));
      for (const [caso, lines] of Object.entries(CASOS)) {
        await pag.goto('about:blank');
        await pag.goto(`http://127.0.0.1:${puerto}/dashboard/index.html#quotes-new`, { waitUntil: 'load' });
        await pag.waitForSelector('.quote-preview', { timeout: 10000 }); // el panel ya ha arrancado y ha abierto el editor
        await pag.evaluate((l) => window.renderAppView('quotes-new', { template: { name: 'Copia', currency: 'EUR', paymentTerms: 'FULL_UPFRONT', lines: l } }), lines);
        await pag.waitForSelector('.quote-preview .preview-total-row-main', { timeout: 10000 });
        // Por debajo de 1100 px el documento se mira en su hoja, con el botón de verdad.
        const sitios = ancho < 1100 ? ['caja', 'hoja'] : ['caja'];
        for (const sitio of sitios) {
          if (sitio === 'hoja') {
            await pag.evaluate(() => document.querySelector('.quote-ver-documento').click());
            await pag.waitForSelector('.quote-documento-modal .preview-total-row-main', { timeout: 5000 });
            await pag.evaluate(() => Promise.all(document.querySelector('.quote-documento-modal').getAnimations({ subtree: true }).map((x) => x.finished)));
          }
          const m = await pag.evaluate(() => {
            const caja = document.querySelector('.quote-preview');
            for (const d of caja.querySelectorAll('details')) d.open = true;
            caja.scrollIntoView({ block: 'center', behavior: 'instant' });
            const total = caja.querySelector('.preview-total-row-main');
            const recorte = (n) => { // lo que dejan ver, a la vez, todas las cajas que recortan por encima de `n`
              let arriba = 0; let abajo = window.innerHeight;
              for (let p = n.parentElement; p && p !== document.body; p = p.parentElement) {
                if (/auto|scroll|hidden/.test(getComputedStyle(p).overflowY)) { const r = p.getBoundingClientRect(); arriba = Math.max(arriba, r.top); abajo = Math.min(abajo, r.bottom); }
              }
              return { arriba, abajo };
            };
            const mide = () => { const r = total.getBoundingClientRect(); const c = recorte(total); return Math.round(Math.min(c.abajo - r.bottom, r.top - c.arriba)); };
            const cajas = [caja, caja.closest('.modal-body')].filter(Boolean);
            const desliza = (y) => cajas.forEach((c) => { c.scrollTop = y; });
            desliza(0); const alAbrir = mide();
            desliza(1e6); const alFinal = mide();
            // Al final del todo, la última fila de la tabla no puede quedar tapada por los totales.
            const filas = caja.querySelectorAll('.preview-lines-table tbody tr');
            const ultima = filas[filas.length - 1].getBoundingClientRect().bottom;
            const tapa = Math.round(ultima - caja.querySelector('.preview-totals-block').getBoundingClientRect().top);
            desliza(0);
            return { rotulo: total.textContent, filas: filas.length, abiertos: caja.querySelectorAll('details[open]').length, alAbrir, alFinal, tapa, contenido: caja.scrollHeight, caja: caja.clientHeight };
          });
          const donde = `${caso} · ${ancho} · ${sitio}`;
          t.diagnostic(`${donde}: ${JSON.stringify(m)}`);
          if (process.env.CAPTURAS_2160C) await pag.screenshot({ path: path.join(process.env.CAPTURAS_2160C, `${caso}-${ancho}-${sitio}.png`) });
          assert.match(m.rotulo, /^Total presupuesto/, `🔴 CIEGO ${donde}`);
          assert.equal(m.abiertos, caso === 'apartado-desplegado' ? 1 : 0, `🔴 CIEGO ${donde}: apartados desplegados`);
          if (m.alAbrir < 0) fallos.push(`${donde}: el total queda ${-m.alAbrir} px fuera al abrir`);
          if (m.alFinal < 0) fallos.push(`${donde}: el total queda ${-m.alFinal} px fuera al final`);
          if (m.tapa > 0) fallos.push(`${donde}: los totales tapan ${m.tapa} px de la última línea al final`);
        }
      }
      await pag.close();
    }));
  } finally { await nav.close(); srv.close(); }
  assert.deepEqual(fallos.sort(), []);
});
