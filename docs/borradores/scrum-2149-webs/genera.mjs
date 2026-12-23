// SCRUM-2149 · PRUEBA PRIVADA de las dos webs. NO SE PUBLICA: ni un byte de `public/` cambia.
//
//   node docs/borradores/scrum-2149-webs/genera.mjs <carpeta de salida FUERA del repo> [--sin-marcas] [--cerebro=A|B]
//
// --cerebro: solo la consultoría, con el cerebro puesto. A = el animado de hoy; B = quieto, verde de YaQu, sin chispas.
//
// Copia `public/` a la carpeta, aplica la letra, los colores, los adornos y las frases propuestas, y hace
// las capturas antes/después a 390 y 1280. Cada sustitución tiene que casar las veces declaradas: si no, para.
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import puppeteer from 'puppeteer-core';
import { abrirNavegador } from '../../../scripts/_banco-lista.mjs';

const AQUI = path.dirname(fileURLToPath(import.meta.url));
const RAIZ = path.resolve(AQUI, '../../..');
const SALIDA = path.resolve(process.argv[2] || '');
const MARCAS = !process.argv.includes('--sin-marcas');
const CEREBRO = (process.argv.find((x) => x.startsWith('--cerebro=')) || '').slice(10);
if (CEREBRO && !/^[AB]$/.test(CEREBRO)) { console.error('🔴 --cerebro=A o --cerebro=B'); process.exit(2); }
if (!process.argv[2] || SALIDA.startsWith(RAIZ)) { console.error('🔴 la salida va FUERA del repo'); process.exit(2); }
const ANTES = path.join(RAIZ, 'public');
const SITIO = path.join(SALIDA, 'sitio');
const FOTOS = path.join(SALIDA, 'capturas');
const { frases, adornos } = JSON.parse(fs.readFileSync(path.join(AQUI, 'frases.json'), 'utf8'));

fs.rmSync(SITIO, { recursive: true, force: true });
fs.cpSync(ANTES, SITIO, { recursive: true, filter: (o) => !/[\\/]public[\\/](dashboard|sw\.js)/.test(o) });
fs.mkdirSync(FOTOS, { recursive: true });
fs.copyFileSync(path.join(AQUI, 'archivo-latin.woff2'), path.join(SITIO, 'fonts/archivo-latin.woff2'));
fs.copyFileSync(path.join(AQUI, 'OFL.txt'), path.join(SITIO, 'fonts/archivo-OFL.txt'));
fs.copyFileSync(path.join(AQUI, 'prueba.css'), path.join(SITIO, 'prueba-2149.css'));

const lee = (r) => fs.readFileSync(path.join(SITIO, r), 'utf8').replace(/\r\n/g, '\n');
const escribe = (r, t) => fs.writeFileSync(path.join(SITIO, r), t);
function cambia(ruta, de, a, veces = 1) {
  const t = lee(ruta); const n = t.split(de).length - 1;
  if (n !== veces) { console.error(`🔴 ${ruta}: «${de.slice(0, 70)}» sale ${n} veces y esperaba ${veces}`); process.exit(1); }
  escribe(ruta, t.split(de).join(a));
}
for (const f of frases) cambia(f.fichero, f.de, f.antes + `<span class="p2149">${f.propuesta}</span>` + f.despues, f.veces || 1);
for (const f of adornos) cambia(f.fichero, f.de, f.a, f.veces || 1);
for (const r of ['consultoria/consultoria.css', 'landing.css', 'portada.js', 'consultoria/consultoria.js']) {
  escribe(r, lee(r).replace(/#46FFA6/gi, '#22c55e').replace(/#63FFB5/gi, '#16a34a').replace(/70, ?255, ?166/g, '34,197,94'));
}
cambia('portada.js', 'vec3(0.275, 1.0, 0.651)', 'vec3(0.133, 0.773, 0.369)', 2); // el mismo verde, en el sombreador
const HOJA = '<link rel="stylesheet" href="/prueba-2149.css">' + (CEREBRO ? '<link rel="stylesheet" href="/cerebro-2149.css">' : '');
if (CEREBRO) {
  fs.copyFileSync(path.join(AQUI, 'cerebro.css'), path.join(SITIO, 'cerebro-2149.css'));
  const js = 'consultoria/consultoria.js';
  // El cerebro solo en el arranque y en su sitio: a la derecha (ordenador) o encima del titular (móvil).
  cambia(js, "d: [0, 0.08, 0.95, 0.62], m: [0, 0.17, 0.6, 0.55]", "d: [0.5, 0.02, 0.74, 0.9], m: [0, 0.56, 0.36, 0.95]");
  cambia(js, 'function mezcla() {', 'function mezcla() { return [[0, 1]];');
  if (CEREBRO === 'A') {
    // La página sigue quieta; el cerebro se mueve como hoy, salvo que el visitante pida menos movimiento.
    let t = lee(js); const i = t.indexOf('function pintaFondoYa(t) {'); const k = t.indexOf('/* ── ① la intro');
    if (i < 0 || k < i) { console.error('🔴 no encuentro el bucle del cerebro'); process.exit(1); }
    t = t.slice(0, i) + t.slice(i, k).replace(/\breduce\b/g, 'quietoCerebro') + t.slice(k);
    escribe(js, t);
    cambia(js, 'var finoPuntero =', 'var quietoCerebro = window.__menosMovimiento === true;\n  var finoPuntero =');
    cambia(js, 'if (!marcoVivo && !reduce)', 'if (!marcoVivo && !quietoCerebro)');
    cambia(js, 'fondo.tam(); if (reduce)', 'fondo.tam(); if (quietoCerebro)');
    cambia(js, 'alArrancar.push(function () { if (reduce) pintaFondo(0); });', 'alArrancar.push(function () { if (quietoCerebro) pintaFondo(0); else arrancaMarco(); });');
  } else {
    cambia(js, 'try { if (P) fondo = creaMotor();', "try { if (false) fondo = creaMotor();"); // B es una imagen: sin WebGL
    cambia(js, "cerebro-640.webp' : 'cerebro-1120.webp", "/consultoria/cerebro-640.webp' : '/consultoria/cerebro-1120.webp");
  }
}
// Todo quieto: el mismo camino que ya tiene la página para quien pide menos movimiento.
const QUIETO = '<script>(function(){var m=window.matchMedia.bind(window);window.__menosMovimiento=m("(prefers-reduced-motion: reduce)").matches;window.matchMedia=function(q){return /prefers-reduced-motion/.test(q)?{matches:true,media:q,addEventListener:function(){},removeEventListener:function(){},addListener:function(){},removeListener:function(){}}:m(q)}})()</script>';
for (const r of ['index.html', 'consultoria/index.html']) {
  const t = lee(r);
  const quieto = r.startsWith('consultoria') ? QUIETO : '';
  escribe(r, t.replace('</head>', `<meta name="robots" content="noindex,nofollow">${HOJA}${quieto}</head>`).replace(/<body([^>]*)>/, `<body$1 data-prueba="2149${MARCAS ? ' marcas' : ''}"${CEREBRO && r.startsWith('consultoria') ? ` data-cerebro="${CEREBRO}"` : ''}>`));
}

const TIPOS = { '.html': 'text/html; charset=utf-8', '.css': 'text/css', '.js': 'text/javascript', '.woff2': 'font/woff2', '.webp': 'image/webp', '.png': 'image/png', '.svg': 'image/svg+xml', '.json': 'application/json' };
const sirve = (raiz) => new Promise((ok) => {
  const s = http.createServer((q, r) => {
    let p = decodeURIComponent(new URL(q.url, 'http://x').pathname); if (p.endsWith('/')) p += 'index.html';
    const f = path.join(raiz, p);
    if (!f.startsWith(raiz) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) { r.writeHead(404); return r.end(); }
    r.writeHead(200, { 'Content-Type': TIPOS[path.extname(f)] || 'application/octet-stream' }); fs.createReadStream(f).pipe(r);
  });
  s.listen(0, '127.0.0.1', () => ok({ s, puerto: s.address().port }));
});

const { browser } = await abrirNavegador(puppeteer);
let mal = 0; const huecoAntes = new Map(); // un hueco que ya estaba no es de la prueba
const a = await sirve(ANTES); const d = await sirve(SITIO);
const trabajos = [];
for (const [momento, puerto] of [['antes', a.puerto], ['despues', d.puerto]])
  for (const [web, ruta] of CEREBRO ? [['consultoria', '/consultoria/']] : [['consultoria', '/consultoria/'], ['erp', '/']])
    for (const ancho of [390, 1280]) trabajos.push({ momento, puerto, web, ruta, ancho });
async function foto({ momento, puerto, web, ruta, ancho }) {
  const page = await browser.newPage(); const errores = [];
  page.on('pageerror', (e) => errores.push(String(e.message).slice(0, 160)));
  await page.setViewport({ width: ancho, height: ancho === 390 ? 844 : 900 });
  if (momento === 'antes') await page.emulateMediaFeatures([{ name: 'prefers-reduced-motion', value: 'reduce' }]);
  await page.goto(`http://127.0.0.1:${puerto}${ruta}`, { waitUntil: 'load' });
  await page.evaluate(() => document.fonts.ready);
  await new Promise((r) => setTimeout(r, CEREBRO ? 4000 : 1200));
  const m = await page.evaluate(() => {
    const visible = (e) => { const b = e.getBoundingClientRect(); const s = getComputedStyle(e); return b.width > 0 && b.height > 0 && s.visibility !== 'hidden'; };
    const t = [...document.querySelectorAll('h1,h2')].filter(visible);
    // El hueco en blanco más alto entre dos cosas que se ven, y los textos estrujados en una columna estrecha.
    const cajas = [...document.querySelectorAll('h1,h2,h3,p,li,a,button,label,input,img,svg,b,canvas')].filter(visible)
      .filter((e) => getComputedStyle(e).position !== 'fixed').map((e) => e.getBoundingClientRect()).map((b) => [b.top + scrollY, b.bottom + scrollY]).sort((x, y) => x[0] - y[0]);
    let fin = 0, hueco = 0, donde = 0;
    for (const [i, f] of cajas) { if (i - fin > hueco) { hueco = i - fin; donde = fin; } fin = Math.max(fin, f); }
    const estrujados = [...document.querySelectorAll('p,li span,li b')].filter(visible).filter((e) => { const b = e.getBoundingClientRect(); return b.width < 90 && b.height > 120; }).length;
    return { hueco: Math.round(hueco), donde: Math.round(donde), estrujados, desborda: document.documentElement.scrollWidth - innerWidth, alto: document.documentElement.scrollHeight,
      titulares: t.length, enArchivo: t.filter((e) => /^"?Archivo/.test(getComputedStyle(e).fontFamily)).length,
      archivoCargada: [...document.fonts].some((f) => /Archivo/.test(f.family) && f.status === 'loaded'),
      propuestas: document.querySelectorAll('.p2149').length, propuestasVisibles: [...document.querySelectorAll('.p2149')].filter(visible).length,
      lienzos: [...document.querySelectorAll('canvas')].filter(visible).length };
  });
  await page.screenshot({ path: path.join(FOTOS, `${momento}-${web}-${ancho}-inicio.png`) });
  await page.screenshot({ path: path.join(FOTOS, `${momento}-${web}-${ancho}-entera.png`), fullPage: true });
  console.log(momento, web, ancho, JSON.stringify(m), errores.length ? 'ERRORES ' + errores.join(' | ') : '');
  if (momento === 'antes') huecoAntes.set(web + ancho, m.hueco);
  if (momento === 'despues' && (errores.length || m.hueco > Math.max(420, (huecoAntes.get(web + ancho) || 0) + 20) || m.estrujados || m.desborda > 0 || m.enArchivo !== m.titulares || !m.archivoCargada)) mal++;
  await page.close();
}
// En serie: una pestaña en segundo plano no pinta, y su captura caduca.
for (const t of trabajos) if (!CEREBRO || t.momento === 'despues') await foto(t);
if (CEREBRO) for (const menos of [false, true]) { // ¿se mueve cuando debe, y se queda quieto cuando se pide?
  const page = await browser.newPage(); await page.setViewport({ width: 1280, height: 900 });
  await page.emulateMediaFeatures([{ name: 'prefers-reduced-motion', value: menos ? 'reduce' : 'no-preference' }]);
  await page.goto(`http://127.0.0.1:${d.puerto}/consultoria/`, { waitUntil: 'load' });
  await new Promise((r) => setTimeout(r, 3500)); const u = await page.screenshot({ encoding: 'base64' });
  await new Promise((r) => setTimeout(r, 1500)); const v = await page.screenshot({ encoding: 'base64' });
  const mueve = u !== v; const debe = CEREBRO === 'A' && !menos;
  console.log(`movimiento reducido=${menos}: ${mueve ? 'se mueve' : 'quieto'}${mueve === debe ? '' : ' 🔴'}`); if (mueve !== debe) mal++;
  if (menos) fs.writeFileSync(path.join(FOTOS, 'quieto-consultoria-1280-inicio.png'), Buffer.from(v, 'base64'));
  await page.close();
}
await browser.close(); a.s.close(); d.s.close();
console.log(mal ? `🔴 ${mal} vistas con problema` : '✓ sin problemas en las vistas nuevas');
process.exit(mal ? 1 : 0);
