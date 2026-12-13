// SCRUM-2048 · banco de capturas de la portada (public/index.html) a 390 y 1440.
// Uso: node docs/master/evidencias/SCRUM-2048/capturar-portada.mjs <carpeta-salida> <prefijo> [arbol]
// Sirve `public/` del árbol indicado (por defecto, este) desde el DISCO y responde
// `/public/founding-status` con el valor MEDIDO en yaqu.app el 13-dic-2026
// ({"price":9.9,"seatsTotal":20,"seatsLeft":20,"taken":0}): oferta a la vista, sin escasez.
// Ronda 2: el lienzo de puntos es FIJO, así que la página entera se compone pantallazo a pantallazo, desplazando de
// verdad (con fullPage los puntos solo saldrían en el primero). PUNTOS=2d fuerza el respaldo sin WebGL;
// QUIETO=1 emula prefers-reduced-motion; SOLO=390|1440 limita el ancho; PASOS=1 deja cada pantallazo suelto.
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

const nav = await lanzarNavegador(puppeteer, { args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const hechas = [];
const errores = [];
const espera = (ms) => new Promise((r) => setTimeout(r, ms));
try {
  for (const ancho of [390, 1440]) {
    if (process.env.SOLO && Number(process.env.SOLO) !== ancho) continue;
    const alto = ancho < 600 ? 844 : 900;
    const page = await nav.newPage();
    page.on('pageerror', (e) => errores.push(`${ancho}: ${e.message}`));
    page.on('console', (m) => { if (m.type() === 'error') errores.push(`${ancho}: ${m.text()}`); });
    await page.setViewport({ width: ancho, height: alto, deviceScaleFactor: ancho < 600 ? 2 : 1 });
    if (process.env.QUIETO) await page.emulateMediaFeatures([{ name: 'prefers-reduced-motion', value: 'reduce' }]);
    await page.goto(`http://127.0.0.1:${PUERTO}/?puntos=${process.env.PUNTOS || 'todos'}`, { waitUntil: 'networkidle0' });
    await espera(6500); // la entrada de los puntos y la firma, terminadas (en este banco pinta la CPU)
    const anchoDoc = await page.evaluate(() => document.documentElement.scrollWidth);
    const pliegue = path.join(SALIDA, `${PREFIJO}-${ancho}-pliegue.png`);
    const entera = path.join(SALIDA, `${PREFIJO}-${ancho}-entera.png`);
    await page.screenshot({ path: pliegue });
    // la página entera: la cabecera deja de ser pegajosa para no repetirse en cada trozo
    await page.evaluate(() => { document.documentElement.style.scrollBehavior = 'auto'; document.querySelector('.nav').style.position = 'relative'; });
    // en el móvil la figura pegajosa va encima del texto: al coser los trozos cortaría titulares que en la mano no se cortan
    if (ancho < 600) await page.evaluate(() => { for (const e of document.querySelectorAll('.escena')) { e.style.position = 'relative'; e.style.top = 'auto'; } });
    const total = await page.evaluate(() => document.documentElement.scrollHeight);
    const trozos = [];
    for (let y = 0, n = 1; y < total; y += alto, n++) {
      const real = Math.min(y, total - alto);
      await page.evaluate((v) => scrollTo(0, v), real);
      await espera(3800);
      const buf = await page.screenshot({ encoding: 'base64' });
      if (process.env.PASOS) fs.writeFileSync(path.join(SALIDA, `${PREFIJO}-${ancho}-paso${String(n).padStart(2, '0')}.png`), Buffer.from(buf, 'base64'));
      trozos.push({ buf, corte: y - real });
    }
    await page.close();
    const mesa = await nav.newPage();
    // se compone en un canvas 2D: una captura de más de 8.192 px de alto sale repetida (tope de textura)
    const url = await mesa.evaluate(async (ts, w, h, tot, k) => {
      const c = document.createElement('canvas'); c.width = w * k; c.height = tot * k; const g = c.getContext('2d'); g.scale(k, k);
      let y = 0;
      for (const t of ts) {
        const im = new Image(); im.src = 'data:image/png;base64,' + t.buf; await im.decode();
        g.drawImage(im, 0, t.corte * im.height / h, im.width, (h - t.corte) * im.height / h, 0, y, w, h - t.corte); y += h - t.corte;
      }
      return c.toDataURL('image/png');
    }, trozos, ancho, alto, total, ancho < 600 ? 2 : 1);
    fs.writeFileSync(entera, Buffer.from(url.split(',')[1], 'base64'));
    await mesa.close();
    hechas.push({ ancho, anchoDoc, total, desborda: anchoDoc > ancho, pliegue, entera });
  }
} finally {
  await nav.close();
  srv.close();
}
for (const h of hechas) console.log(`${h.ancho}px · scrollWidth=${h.anchoDoc}${h.desborda ? ' 🔴 DESBORDA' : ''} · alto=${h.total} · ${h.pliegue} · ${h.entera}`);
for (const e of errores) console.log('🔴 error en la página · ' + e);
console.log(`capturas=${hechas.length * 2} · esperadas=${process.env.SOLO ? 2 : 4} · errores=${errores.length}`);
process.exit(hechas.length === (process.env.SOLO ? 1 : 2) && !errores.length ? 0 : 1);
