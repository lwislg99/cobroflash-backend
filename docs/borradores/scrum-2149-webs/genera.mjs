// SCRUM-2149 · PRUEBA PRIVADA de las dos webs. NO SE PUBLICA: ni un byte de `public/` cambia.
//
//   node docs/borradores/scrum-2149-webs/genera.mjs <carpeta de salida FUERA del repo> --aspecto=A|B
//
// Los hologramas se quedan todos. A = el cerebro en el arranque; B = una vivienda con su instalación (vivienda.js).
//
// Copia `public/` a la carpeta, aplica la letra, los colores, los adornos y las 10 frases FIRMADAS, y hace
// las capturas a 390 y 1280, sección por sección. Cada sustitución tiene que casar las veces declaradas: si no, para.
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import puppeteer from 'puppeteer-core';
import { abrirNavegador } from '../../../scripts/_banco-lista.mjs';

const AQUI = path.dirname(fileURLToPath(import.meta.url));
const RAIZ = path.resolve(AQUI, '../../..');
const SALIDA = path.resolve(process.argv[2] || '');
const ASPECTO = (process.argv.find((x) => x.startsWith('--aspecto=')) || '').slice(10);
if (!/^[AB]$/.test(ASPECTO)) { console.error('🔴 --aspecto=A o --aspecto=B'); process.exit(2); }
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
for (const [de, a] of [['prueba.css', 'prueba-2149.css'], ['aspecto.css', 'aspecto-2149.css'], ['vivienda.js', 'vivienda-2149.js']]) fs.copyFileSync(path.join(AQUI, de), path.join(SITIO, a));

const lee = (r) => fs.readFileSync(path.join(SITIO, r), 'utf8').replace(/\r\n/g, '\n');
const escribe = (r, t) => fs.writeFileSync(path.join(SITIO, r), t);
function cambia(ruta, de, a, veces = 1) {
  const t = lee(ruta); const n = t.split(de).length - 1;
  if (n !== veces) { console.error(`🔴 ${ruta}: «${de.slice(0, 70)}» sale ${n} veces y esperaba ${veces}`); process.exit(1); }
  escribe(ruta, t.split(de).join(a));
}
for (const f of frases) cambia(f.fichero, f.de, f.antes + f.propuesta + f.despues, f.veces || 1);
for (const f of adornos) cambia(f.fichero, f.de, f.a, f.veces || 1);
for (const r of ['consultoria/consultoria.css', 'landing.css', 'portada.js', 'consultoria/consultoria.js']) {
  escribe(r, lee(r).replace(/#46FFA6/gi, '#22c55e').replace(/#63FFB5/gi, '#16a34a').replace(/70, ?255, ?166/g, '34,197,94'));
}
cambia('portada.js', 'vec3(0.275, 1.0, 0.651)', 'vec3(0.133, 0.773, 0.369)', 2); // el mismo verde, en el sombreador
// ── los hologramas: verde de YaQu, menos brillo, sin chispas; cada uno donde estaba ──
const JS = 'consultoria/consultoria.js', PT = 'consultoria/particulas.js';
cambia(PT, '0.278, 0.902, 0.667', '0.133, 0.773, 0.369', 2);
cambia(PT, '0.063, 0.224, 0.184', '0.035, 0.180, 0.090');
cambia(PT, '0.51, 1.0, 0.82', '0.290, 0.870, 0.500', 2);
cambia(PT, 'vec3(0.85, 1.0, 0.94)', 'vec3(0.525, 0.937, 0.675)', 2);
cambia(PT, 'vec3(0.92, 1.0, 0.96)', 'vec3(0.525, 0.937, 0.675)');
cambia(JS, "Math.round(70 - 36 * f) + ',' + Math.round(255 - 44 * f) + ',' + Math.round(166 + 72 * f)", "'34,197,94'"); // la «Qu» de puntos
cambia(JS, '#22d3ee', '#16a34a', lee(JS).split('#22d3ee').length - 1);
if (ASPECTO === 'B') cambia(JS, 'vigia.ok = false; vigia.desde = performance.now();', 'vigia.ok = true; forma.hechas = 99; return;'); // en B el arranque no enciende el lienzo: no es una avería
// En móvil cada holograma va en su hueco, encima del titular, y sube con la página: nunca detrás del texto.
cambia(JS, "if (nombre === 'recibo') q = poseRecibo(q);", `if (nombre === 'recibo') q = poseRecibo(q);
      else if (m && !intro.activa) { var h2149 = anclas[par[0]].querySelector('.ofi-hueco,.orbe'), r2149 = (h2149 || anclas[par[0]]).getBoundingClientRect(); q = [nombre === 'metodo' || nombre === 'enfoque' || nombre === 'casos' ? 0 : q[0], 1 - 2 * (r2149.top + (h2149 ? r2149.height / 2 - 20 : 145)) / innerHeight, q[2], Math.max(q[3], q[3] && 0.7)]; }`);
cambia(JS, 'm: [0.78, 0, 0.5, 0.35]', 'm: [0.78, 0, 0.3, 0.7]');
cambia(JS, 'd: [-0.5, -0.53, 0.38, 1]', 'd: [-0.5, -0.63, 0.31, 1]'); // el ADN, por debajo del párrafo
cambia(JS, 'if (reduce) iaP = 1;', 'if (reduce || movil()) iaP = 1;'); // en móvil sube con la página: se enseña ya armada
// Quieto no es clavado: sin animación, la figura cambia de sitio con su sección en vez de quedarse detrás de todas.
cambia(JS, 'alArrancar.push(function () { if (reduce) pintaFondo(0); });', "alArrancar.push(function () { if (reduce) { pintaFondo(0); addEventListener('scroll', function () { pintaFondo(0); }, { passive: true }); } });");
cambia(JS, 'bloom: reduce ? 0 : (', 'bloom: 0 * (');
cambia(JS, 'pulso: reduce ? 0 : 1', 'pulso: 0');
cambia(JS, 'if (!reduce) verImg = 0;', 'verImg = 0;'); // con movimiento reducido, los mismos puntos quietos: la imagen no va en el verde de YaQu
cambia(JS, 'if (cifrasHechas || reduce) return;', 'return;'); // las cifras no cuentan
// Sin pantalla negra de entrada: el holograma se arma en su sitio mientras el titular ya se lee.
cambia(JS, 'if (fondo && !reduce && !location.hash) {', 'if (false) {');
cambia(JS, 'build: intro.activa ? intro.build : b,', 'build: reduce ? b : b * suave((t - (window.__t2149 || (window.__t2149 = t))) / 3200),');
if (ASPECTO === 'A') cambia(JS, 'd: [0, 0.08, 0.95, 0.62], m: [0, 0.17, 0.6, 0.55]', 'd: [0.5, 0.02, 0.74, 0.9], m: [0, 0.5, 0.38, 0.95]');
else cambia(JS, 'd: [0, 0.08, 0.95, 0.62], m: [0, 0.17, 0.6, 0.55]', 'd: [0.55, 0.25, 0.6, 0], m: [0.35, 0.44, 0.42, 0]'); // el cerebro espera a «El enfoque»
for (const r of ['index.html', 'consultoria/index.html']) {
  const con = r.startsWith('consultoria');
  escribe(r, lee(r).replace('</head>', `<meta name="robots" content="noindex,nofollow"><link rel="stylesheet" href="/prueba-2149.css">${con ? '<link rel="stylesheet" href="/aspecto-2149.css">' : ''}</head>`)
    .replace(/<body([^>]*)>/, `<body$1 data-prueba="2149" data-aspecto="${ASPECTO}">`)
    .replace('</body>', `${con && ASPECTO === 'B' ? '<script src="/vivienda-2149.js" defer></script>' : ''}</body>`));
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
let mal = 0; const d = await sirve(SITIO);
const SECCIONES = ['hero', 'enfoque', 'metodo', 'oficina-sec', 'ia', 'base', 'casos', 'contacto'];
async function abre(ancho, ruta, menos) {
  const page = await browser.newPage(); page.errores = [];
  page.on('pageerror', (e) => page.errores.push(String(e.message).slice(0, 160)));
  await page.setViewport({ width: ancho, height: ancho === 390 ? 844 : 900 });
  await page.emulateMediaFeatures([{ name: 'prefers-reduced-motion', value: menos ? 'reduce' : 'no-preference' }]);
  await page.goto(`http://127.0.0.1:${d.puerto}${ruta}`, { waitUntil: 'load' });
  await page.evaluate(() => document.fonts.ready);
  return page;
}
const espera = (ms) => new Promise((r) => setTimeout(r, ms));
for (const ancho of [390, 1280]) {
  const page = await abre(ancho, '/consultoria/', false);
  await espera(6500);
  for (const [i, id] of SECCIONES.entries()) {
    // En una escena fija, al 70 % de su recorrido; en las demás, su principio.
    await page.evaluate((s) => { const e = document.getElementById(s), r = e.getBoundingClientRect(), y = r.top + scrollY; const fija = getComputedStyle(e.querySelector('.met-escena,.ofi-escena,.ia-escena') || e).position === 'sticky';
      scrollTo({ top: s === 'hero' ? 0 : fija ? y + (r.height - innerHeight) * 0.7 : y - 60, behavior: 'instant' }); }, id);
    await espera(i ? 2600 : 300);
    await page.screenshot({ path: path.join(FOTOS, `${ASPECTO}-${ancho}-${i + 1}-${id}.png`) });
  }
  const m = await page.evaluate(() => {
    const visible = (e) => { const b = e.getBoundingClientRect(); const s = getComputedStyle(e); return b.width > 0 && b.height > 0 && s.visibility !== 'hidden'; };
    const t = [...document.querySelectorAll('h1,h2')].filter(visible), textos = [...document.querySelectorAll('body *')].filter(visible);
    return { desborda: document.documentElement.scrollWidth - innerWidth, titulares: t.length, enArchivo: t.filter((e) => /^"?Archivo/.test(getComputedStyle(e).fontFamily)).length,
      textos: textos.length, mayusculas: textos.filter((e) => getComputedStyle(e).textTransform === 'uppercase').length,
      cifras: [...document.querySelectorAll('.cifras b')].map((e) => e.textContent).join(' '), lienzo: !!document.querySelector('#fondo') && !document.querySelector('.hero.sin-lienzo'), vivienda: !!document.querySelector('#vivienda') };
  });
  console.log(ASPECTO, ancho, JSON.stringify(m), page.errores.length ? 'ERRORES ' + page.errores.join(' | ') : '');
  if (page.errores.length || m.desborda > 0 || m.enArchivo !== m.titulares || m.mayusculas || !m.textos || !m.lienzo || m.vivienda !== (ASPECTO === 'B')) mal++;
  await page.close();
}
for (const menos of [false, true]) { // ¿se mueve cuando debe, y se queda quieto cuando se pide?
  const page = await abre(1280, '/consultoria/', menos);
  await espera(6500); const u = await page.screenshot({ encoding: 'base64' });
  await espera(1500); const v = await page.screenshot({ encoding: 'base64' });
  const mueve = u !== v; if (mueve === menos) mal++;
  console.log(`movimiento reducido=${menos}: ${mueve ? 'se mueve' : 'quieto'}${mueve === menos ? ' 🔴' : ''}`);
  if (menos) fs.writeFileSync(path.join(FOTOS, `${ASPECTO}-1280-quieto.png`), Buffer.from(v, 'base64'));
  await page.close();
}
if (ASPECTO === 'A') for (const ancho of [390, 1280]) { // la web del ERP es la misma en los dos aspectos
  const page = await abre(ancho, '/', false); await espera(4000);
  await page.screenshot({ path: path.join(FOTOS, `erp-${ancho}-inicio.png`) });
  if (page.errores.length) { mal++; console.log('ERRORES erp', page.errores.join(' | ')); }
  await page.close();
}
await browser.close(); d.s.close();
console.log(mal ? `🔴 ${mal} vistas con problema` : '✓ sin problemas en las vistas');
process.exit(mal ? 1 : 0);
