// SCRUM-2149 · banco de las dos webs públicas. No publica ni escribe nada en el repo.
//
//   node docs/borradores/scrum-2149-webs/banco.mjs fotos  <carpeta public> <carpeta de salida> <390|1280>
//   node docs/borradores/scrum-2149-webs/banco.mjs fallos <carpeta public>
//   node docs/borradores/scrum-2149-webs/banco.mjs carga  <carpeta public>
//
// Salida: 0 bien · 1 hay un problema · 2/3 no se pudo mirar (abrirNavegador).
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import zlib from 'node:zlib';
import puppeteer from 'puppeteer-core';
import { abrirNavegador } from '../../../scripts/_banco-lista.mjs';

const [modo, publico, salida, anchoTxt] = process.argv.slice(2);
if (!['fotos', 'fallos', 'carga'].includes(modo) || !publico || !fs.existsSync(path.join(publico, 'consultoria/index.html'))) {
  console.error('🔴 NO SUPE MIRAR: falta el modo o la carpeta public'); process.exit(2);
}
const RAIZ = path.resolve(publico);
const TIPOS = { '.html': 'text/html; charset=utf-8', '.css': 'text/css', '.js': 'text/javascript', '.woff2': 'font/woff2', '.webp': 'image/webp', '.png': 'image/png', '.svg': 'image/svg+xml', '.json': 'application/json' };
const pesos = new Map();
const servidor = http.createServer((q, r) => {
  let p = decodeURIComponent(new URL(q.url, 'http://x').pathname); if (p.endsWith('/')) p += 'index.html';
  const f = path.join(RAIZ, p);
  if (!f.startsWith(RAIZ) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) { r.writeHead(404); return r.end(); }
  let c = fs.readFileSync(f); const cab = { 'Content-Type': TIPOS[path.extname(f)] || 'application/octet-stream' };
  if (/\.(html|css|js|svg|json)$/.test(f)) { c = zlib.gzipSync(c); cab['Content-Encoding'] = 'gzip'; }
  pesos.set(p, c.length); r.writeHead(200, cab); r.end(c);
});
await new Promise((ok) => servidor.listen(0, '127.0.0.1', ok));
const URL0 = `http://127.0.0.1:${servidor.address().port}`;
const { browser } = await abrirNavegador(puppeteer);
const espera = (ms) => new Promise((r) => setTimeout(r, ms));
let mal = 0;

async function pagina(ancho, { menos = false, antes, corta } = {}) {
  const ctx = await browser.createBrowserContext(); const page = await ctx.newPage(); page.errores = []; page.cierra = () => ctx.close();
  page.on('pageerror', (e) => page.errores.push(String(e.message).slice(0, 160)));
  await page.setViewport({ width: ancho, height: ancho === 390 ? 844 : 900 });
  await page.emulateMediaFeatures([{ name: 'prefers-reduced-motion', value: menos ? 'reduce' : 'no-preference' }]);
  if (antes) await page.evaluateOnNewDocument(antes);
  if (corta) { await page.setRequestInterception(true); page.on('request', (q) => { const que = corta(q.url()); if (que === 'cuelga') return; if (que === '404') q.respond({ status: 404, body: '' }); else q.continue(); }); }
  return page;
}
const estado = () => {
  const i = document.getElementById('intro'), h = document.querySelector('.hero h1'), c = h && h.getBoundingClientRect(), s = i && getComputedStyle(i);
  const tapa = !!i && !i.hidden && s.display !== 'none' && +s.opacity > 0.05;
  return { tapa, titular: !!c && c.width > 0 && c.height > 0 && getComputedStyle(h).visibility !== 'hidden', bloqueada: document.body.classList.contains('intro-on') };
};

if (modo === 'fotos') {
  const ancho = +anchoTxt; fs.mkdirSync(salida, { recursive: true });
  const foto = (page, n) => page.screenshot({ path: path.join(salida, `${ancho}-${n}.png`) });
  const page = await pagina(ancho);
  await page.goto(URL0 + '/consultoria/', { waitUntil: 'load' });
  for (const [n, ms] of [['entrada-1', 1500], ['entrada-2', 2000], ['entrada-3', 1700]]) { await espera(ms); await foto(page, n); }
  await page.waitForFunction(() => !document.body.classList.contains('intro-on'), { timeout: 12000 });
  await espera(350); await foto(page, 'entrada-4-se-abre'); await espera(1600);
  const SECCIONES = ['hero', 'enfoque', 'metodo', 'oficina-sec', 'ia', 'base', 'casos', 'contacto'];
  for (const [i, id] of SECCIONES.entries()) {
    // En una escena fija, al 70 % de su recorrido; en las demás, su principio.
    await page.evaluate((s) => { const e = document.getElementById(s), r = e.getBoundingClientRect(), y = r.top + scrollY; const fija = getComputedStyle(e.querySelector('.met-escena,.ofi-escena,.ia-escena') || e).position === 'sticky';
      scrollTo({ top: s === 'hero' ? 0 : fija ? y + (r.height - innerHeight) * 0.7 : y - 60, behavior: 'instant' }); }, id);
    await espera(i ? 2200 : 300); await foto(page, `pag-${i + 1}-${id}`);
  }
  const m = await page.evaluate(() => {
    const ve = (e) => { const b = e.getBoundingClientRect(); return b.width > 0 && b.height > 0 && getComputedStyle(e).visibility !== 'hidden'; };
    const t = [...document.querySelectorAll('h1,h2')].filter(ve), x = [...document.querySelectorAll('body *')].filter(ve);
    return { desborda: document.documentElement.scrollWidth - innerWidth, titulares: t.length, enArchivo: t.filter((e) => /^"?Archivo/.test(getComputedStyle(e).fontFamily)).length,
      textos: x.length, mayusculas: x.filter((e) => getComputedStyle(e).textTransform === 'uppercase').length, cifras: [...document.querySelectorAll('.cifras b')].map((e) => e.textContent).join(' ') };
  });
  console.log(ancho, JSON.stringify(m), page.errores.join(' | '));
  if (page.errores.length || m.desborda > 0 || m.enArchivo !== m.titulares || !m.titulares || m.mayusculas || !m.textos) mal++;
  await page.cierra();
  const q = await pagina(ancho, { menos: true }); await q.goto(URL0 + '/consultoria/', { waitUntil: 'load' }); await espera(3000); await foto(q, 'movimiento-reducido');
  if (q.errores.length) { mal++; console.log(q.errores.join(' | ')); } await q.cierra();
  const e = await pagina(ancho); await e.goto(URL0 + '/', { waitUntil: 'load' }); await espera(3500); await foto(e, 'erp-inicio');
  if (e.errores.length) { mal++; console.log(e.errores.join(' | ')); } await e.cierra();
}

if (modo === 'fallos') {
  const SIN_GL = () => { const o = HTMLCanvasElement.prototype.getContext; HTMLCanvasElement.prototype.getContext = function (k, ...r) { return /webgl/.test(k) ? null : o.call(this, k, ...r); }; };
  const SIN_RAF = () => { window.requestAnimationFrame = () => 0; };
  const PINTA_MAL = () => { WebGLRenderingContext.prototype.drawArrays = () => { throw new Error('a propósito'); }; };
  const CASOS = [ // [nombre, opciones, tope en ms hasta ver la página, ¿tiene que haber entrada?, gesto, ruta]
    ['normal', {}, 9900, true],
    ['Saltar', {}, 3600, true, (p) => p.click('#intro-saltar')],
    ['Escape', {}, 3600, true, (p) => p.keyboard.press('Escape')],
    ['sin WebGL', { antes: SIN_GL }, 1500, false],
    ['el motor no llega (404)', { corta: (u) => u.includes('particulas.js') ? '404' : '' }, 1500, false],
    ['la imagen no llega nunca', { corta: (u) => u.includes('cerebro-') ? 'cuelga' : '' }, 9900, true],
    ['la animación no corre', { antes: SIN_RAF }, 10200, true],
    ['el pintado lanza un error', { antes: PINTA_MAL }, 9900, null],
    ['consultoria.js no llega (404)', { corta: (u) => u.includes('consultoria.js') ? '404' : '' }, 1500, false],
    ['movimiento reducido', { menos: true }, 1500, false],
    ['con ancla (#contacto)', {}, 1500, false, null, '/consultoria/#contacto'],
  ];
  const mide = async ([nombre, op, tope, quiere, gesto, ruta], ancho) => {
    const page = await pagina(ancho, op); await page.goto(URL0 + (ruta || '/consultoria/'), { waitUntil: 'domcontentloaded' }); const t0 = Date.now();
    let hubo = false, visto = -1;
    if (gesto) { await espera(1500); hubo = (await page.evaluate(estado)).tapa; await gesto(page); }
    while (Date.now() - t0 < 12000) { const e = await page.evaluate(estado); hubo ||= e.tapa; if (!e.tapa && e.titular && !e.bloqueada) { visto = Date.now() - t0; break; } await espera(100); }
    const bien = visto >= 0 && visto <= tope && (quiere === null || hubo === quiere); if (!bien) mal++;
    await page.cierra();
    return `${bien ? '✓' : '🔴'} ${ancho} · ${nombre}: entrada=${hubo ? 'sí' : 'no'} · página a la vista a los ${visto} ms (tope ${tope})`;
  };
  for (const ancho of [390, 1280]) for (const c of CASOS) console.log(await mide(c, ancho));
  console.log(`casos: ${CASOS.length * 2}`);
}

if (modo === 'carga') { // 4G lenta (1,6 Mb/s, 150 ms) y procesador 4 veces más lento; mediana de 3
  for (const ruta of ['/consultoria/', '/']) {
    const v = [];
    for (let i = 0; i < 3; i++) {
      const page = await pagina(390, { antes: () => { new PerformanceObserver((l) => { for (const e of l.getEntries()) window.__lcp = e.startTime; }).observe({ type: 'largest-contentful-paint', buffered: true }); } });
      const c = await page.createCDPSession(); await c.send('Network.enable'); pesos.clear();
      await c.send('Network.emulateNetworkConditions', { offline: false, latency: 150, downloadThroughput: 200000, uploadThroughput: 93750 }); await c.send('Emulation.setCPUThrottlingRate', { rate: 4 });
      await page.goto(URL0 + ruta, { waitUntil: 'load' }); await espera(2500);
      v.push(await page.evaluate(() => ({ fcp: performance.getEntriesByName('first-contentful-paint')[0]?.startTime, lcp: window.__lcp, load: performance.getEntriesByType('navigation')[0].loadEventEnd }))); await page.cierra();
    }
    const med = (k) => Math.round(v.map((x) => x[k]).sort((a, b) => a - b)[1]);
    if (![med('fcp'), med('lcp'), med('load')].every((x) => x > 0)) { mal++; console.log('🔴 NO PUDE MEDIR', JSON.stringify(v)); }
    const kb = (re) => ([...pesos].filter(([p]) => re.test(p)).reduce((s, [, n]) => s + n, 0) / 1024).toFixed(0);
    console.log(`${ruta} · ${pesos.size} ficheros · ${kb(/./)} KB (js ${kb(/\.js$/)} · css ${kb(/\.css$/)} · fuentes ${kb(/woff2$/)} · imágenes ${kb(/(webp|png|svg)$/)}) · primer pintado ${med('fcp')} ms · pintado mayor ${med('lcp')} ms · carga ${med('load')} ms`);
  }
}
await browser.close(); servidor.close();
console.log(mal ? `🔴 ${mal} con problema` : '✓ sin problemas');
process.exit(mal ? 1 : 0);
