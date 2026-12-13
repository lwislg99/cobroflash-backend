// SCRUM-2048 · banco de capturas de la portada (public/index.html) a 390 y 1440.
// Uso: node docs/master/evidencias/SCRUM-2048/capturar-portada.mjs <carpeta-salida> <prefijo> [arbol]
// Sirve `public/` del árbol indicado (por defecto, este) desde el DISCO y responde
// `/public/founding-status` con el valor MEDIDO en yaqu.app el 13-dic-2026
// ({"price":9.9,"seatsTotal":20,"seatsLeft":20,"taken":0}): oferta a la vista, sin escasez.
// Saca la página entera y el primer pantallazo. Lo que NO hace: medir nada; para eso están los guards.
import fs from 'node:fs';
import path from 'node:path';
import http from 'node:http';
import { fileURLToPath } from 'node:url';
import puppeteer from 'puppeteer-core';

const AQUI = path.dirname(fileURLToPath(import.meta.url));
const [, , SALIDA, PREFIJO = 'portada', ARBOL = path.resolve(AQUI, '../../../..')] = process.argv;
if (!SALIDA) { console.error('uso: capturar-portada.mjs <salida> <prefijo> [arbol]'); process.exit(2); }
const { lanzarNavegador } = await import(path.join(ARBOL, 'scripts/_navegador.mjs').replace(/\\/g, '/').replace(/^([A-Za-z]):/, 'file:///$1:'));
const PUBLIC = path.join(ARBOL, 'public');
const TIPOS = { '.css': 'text/css', '.js': 'text/javascript', '.html': 'text/html', '.png': 'image/png', '.json': 'application/json', '.svg': 'image/svg+xml', '.woff2': 'font/woff2', '.webp': 'image/webp' };
const FOUNDING = JSON.stringify({ price: 9.9, seatsTotal: 20, seatsLeft: 20, taken: 0 });

const srv = http.createServer((req, res) => {
  let p = decodeURIComponent(req.url.split('?')[0]);
  if (p === '/public/founding-status') { res.writeHead(200, { 'Content-Type': 'application/json' }); return res.end(FOUNDING); }
  if (p.endsWith('/')) p += 'index.html';
  const abs = path.join(PUBLIC, p);
  if (!abs.startsWith(PUBLIC) || !fs.existsSync(abs) || fs.statSync(abs).isDirectory()) { res.writeHead(404); return res.end('no'); }
  res.writeHead(200, { 'Content-Type': TIPOS[path.extname(abs)] || 'application/octet-stream' });
  res.end(fs.readFileSync(abs));
});
await new Promise((r) => srv.listen(0, '127.0.0.1', r));
const PUERTO = srv.address().port;
fs.mkdirSync(SALIDA, { recursive: true });

const nav = await lanzarNavegador(puppeteer);
const hechas = [];
try {
  for (const ancho of [390, 1440]) {
    const page = await nav.newPage();
    await page.setViewport({ width: ancho, height: ancho < 600 ? 844 : 900, deviceScaleFactor: 1 });
    await page.goto(`http://127.0.0.1:${PUERTO}/`, { waitUntil: 'networkidle0' });
    // las animaciones de entrada (.reveal) se dan por vistas: la foto es del estado final
    await page.evaluate(() => document.querySelectorAll('.reveal').forEach((e) => e.classList.add('in')));
    await new Promise((r) => setTimeout(r, 1500));
    const anchoDoc = await page.evaluate(() => document.documentElement.scrollWidth);
    const pliegue = path.join(SALIDA, `${PREFIJO}-${ancho}-pliegue.png`);
    const entera = path.join(SALIDA, `${PREFIJO}-${ancho}-entera.png`);
    await page.screenshot({ path: pliegue });
    await page.screenshot({ path: entera, fullPage: true });
    // TRAMOS=1: además, la página en tramos de 1600 px de alto (para mirarla a tamaño real)
    if (process.env.TRAMOS) {
      const alto = await page.evaluate(() => document.documentElement.scrollHeight);
      for (let y = 0, n = 1; y < alto; y += 1600, n++) {
        await page.screenshot({ path: path.join(SALIDA, `${PREFIJO}-${ancho}-tramo${n}.png`), clip: { x: 0, y, width: ancho, height: Math.min(1600, alto - y) }, captureBeyondViewport: true });
      }
    }
    hechas.push({ ancho, anchoDoc, desborda: anchoDoc > ancho, pliegue, entera });
    await page.close();
  }
} finally {
  await nav.close();
  srv.close();
}
for (const h of hechas) console.log(`${h.ancho}px · scrollWidth=${h.anchoDoc}${h.desborda ? ' 🔴 DESBORDA' : ''} · ${h.pliegue} · ${h.entera}`);
console.log(`capturas=${hechas.length * 2} · esperadas=4`);
process.exit(hechas.length === 2 ? 0 : 1);
