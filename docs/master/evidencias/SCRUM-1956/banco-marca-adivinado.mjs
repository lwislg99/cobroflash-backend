// SCRUM-1956k (S2) · BANCO de navegador de la marca «Lo hemos deducido del título…» en la vista previa del importador.
// El MISMO para «antes» (el front de producción) y «después» (`--arbol`, el front de la rama).
//
//   ① se abre el importador en yaqu.app (cuenta QA, merchant 46; NUNCA la 47) y se pega un CSV SINTÉTICO con títulos
//     abreviados («NOM.», «Domic.», «Pobl.») que el motor de SCRUM-1956i adivina;
//   ② ¿lleva cada columna adivinada su marca, junto a SU desplegable, legible, y anunciada por el desplegable?
//   ③ se cambia A MANO el desplegable de «Pobl.»: ¿se va su marca y se quedan las otras?
//   ④ (solo «después») un plan con un título que trae «<b>…</b>»: ¿sale tal cual, como texto?
//
// 🔴 EN PRODUCCIÓN NO SE ESCRIBE NADA. `POST /admin/customers/import/analizar` NO sale: se contesta AQUÍ con el motor
// REAL compilado de `--motor <carpeta>` (su `dist/`), sin cerebro (no se llama a ningún modelo), como hacen los tests.
// Cualquier otra petición que no sea GET se ABORTA y se apunta. No se pulsa «Importar». La cookie sale de
// `C:/Users/Admin/.yaqu-qa-sesion.txt` y no se imprime. Chrome SIN `--force-color-profile=srgb` (nunca-mas.md §5).
//
// Uso: node banco-marca-adivinado.mjs <salida> --motor <carpeta> [--arbol <carpeta>]
import { createRequire } from 'node:module';
import { createHash } from 'node:crypto';
import { pathToFileURL } from 'node:url';
import fs from 'node:fs';
import path from 'node:path';

const require = createRequire('C:/Users/Admin/AppData/Local/npm-cache/_npx/e41f203b7505f1fb/node_modules/');
const { chromium } = require('playwright-core');

const OUT = process.argv[2];
const arg = (n) => { const i = process.argv.indexOf(n); return i > 0 ? process.argv[i + 1] : null; };
const ARBOL = arg('--arbol');
const MOTOR_DIR = arg('--motor');
const RUTA_MOTOR = MOTOR_DIR && path.join(MOTOR_DIR, 'dist/modules/system/domain/importadorClientes/motor.js');
if (!OUT || !RUTA_MOTOR || !fs.existsSync(RUTA_MOTOR)) {
  console.error('uso: node banco-marca-adivinado.mjs <salida> --motor <carpeta con dist> [--arbol <carpeta>]');
  process.exit(3);
}
if (ARBOL && !fs.existsSync(path.join(ARBOL, 'public/dashboard/js/importadorVistaPrevia.js'))) { console.error('el árbol no tiene el importador'); process.exit(3); }
const motor = await import(pathToFileURL(RUTA_MOTOR).href);
fs.mkdirSync(OUT, { recursive: true });
const cookie = fs.readFileSync('C:/Users/Admin/.yaqu-qa-sesion.txt', 'utf8').trim().replace(/^pf_session=/, '').split(';')[0];
const TIPOS = { '.js': 'application/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8' };

// Datos INVENTADOS. Lo de 1956i: «Email» y «Notas» las reconoce el diccionario; «NOM.», «Domic.», «Pobl.» se adivinan.
const CSV = [
  'Email;NOM.;Domic.;Pobl.;Notas',
  'ana@example.com;Ana Gómez;C/ Mayor 1;Alcalá;cliente de prueba',
  'diego@example.com;Diego Olmo;Avda. Sol 4;Getafe;',
].join('\n');
const RARO = 'Domic<b>x</b>';

const PASADAS = [
  { clave: '390', w: 390, h: 844, movil: true },
  { clave: '1280', w: 1280, h: 800, movil: false },
];
const medida = { modo: ARBOL ? 'despues' : 'antes', arbol: ARBOL, motor: MOTOR_DIR, cuando: new Date().toISOString(), pasadas: {} };
let abortadas = 0;
const cualesAbortadas = new Set();
let servidas = 0;
let analizadas = 0;
let retocarLaProxima = false;

async function contestarAnalizar(route) {
  const cuerpo = JSON.parse(route.request().postData() || '{}');
  const tabla = await motor.leerFichero(Buffer.from(cuerpo.fichero, 'base64'), cuerpo.codificacion);
  const plan = cuerpo.mapeo ? motor.planConMapeo(tabla, cuerpo.mapeo, cuerpo.excluidas ?? []) : await motor.analizar(tabla, {});
  if (retocarLaProxima && !cuerpo.mapeo) { plan.columnas[2].cabecera = RARO; retocarLaProxima = false; }
  const huella = createHash('sha256').update(Buffer.from(cuerpo.fichero, 'base64')).digest('hex');
  analizadas++;
  return route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ ok: true, huella, codificacion: tabla.codificacion, ...plan }) });
}

const leerMarcas = () => {
  const lum = (rgb) => {
    const [r, g, b] = rgb.match(/\d+(\.\d+)?/g).slice(0, 3).map(Number).map((v) => { v /= 255; return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; });
    return 0.2126 * r + 0.7152 * g + 0.0722 * b;
  };
  const fondo = (el) => { for (let e = el; e; e = e.parentElement) { const c = getComputedStyle(e).backgroundColor; if (c && !/rgba\(0, 0, 0, 0\)|transparent/.test(c)) return c; } return 'rgb(255, 255, 255)'; };
  return [...document.querySelectorAll('.imp-rol')].map((sel) => {
    const j = sel.getAttribute('data-col');
    const m = document.querySelector(`[data-nota-col="${j}"] [data-deducida-col="${j}"]`);
    const titulo = document.querySelector(`[data-th-col="${j}"] .imp-cabecera-original`);
    const o = { col: Number(j), titulo: titulo && titulo.textContent, rol: sel.value, describedby: sel.getAttribute('aria-describedby') };
    if (m) {
      const cs = getComputedStyle(m);
      const a = lum(cs.color); const b = lum(fondo(m));
      const rs = sel.getBoundingClientRect(); const rm = m.getBoundingClientRect();
      Object.assign(o, {
        marca: m.textContent, hijos: m.children.length, idCasa: o.describedby === m.id,
        fuente: cs.fontSize, color: cs.color, contraste: Math.round(((Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05)) * 100) / 100,
        bajoSuDesplegable: rm.top >= rs.bottom - 1 && rm.left < rs.right && rm.right > rs.left,
        ancho: Math.round(rm.width),
      });
    }
    return o;
  });
};

const browser = await chromium.launch({ ignoreDefaultArgs: ['--force-color-profile=srgb'] });
try {
  for (const p of PASADAS) {
    const ctx = await browser.newContext({
      viewport: { width: p.w, height: p.h }, deviceScaleFactor: p.movil ? 2 : 1, isMobile: p.movil, hasTouch: p.movil,
      serviceWorkers: 'block', locale: 'es-ES', timezoneId: 'Europe/Madrid',
    });
    await ctx.addCookies([{ name: 'pf_session', value: cookie, domain: 'yaqu.app', path: '/', secure: true, httpOnly: true }]);
    const page = await ctx.newPage();
    await page.route('**/*', async (route) => {
      const req = route.request();
      const u = new URL(req.url());
      if (req.method() === 'POST' && u.hostname === 'yaqu.app' && u.pathname === '/admin/customers/import/analizar') return contestarAnalizar(route);
      if (req.method() !== 'GET') { abortadas++; cualesAbortadas.add(`${req.method()} ${u.pathname}`); return route.abort(); }
      if (ARBOL && u.hostname === 'yaqu.app' && /^\/dashboard\/(js|css)\/[\w.-]+\.(js|css)$/.test(u.pathname)) {
        const f = path.join(ARBOL, 'public', u.pathname);
        if (fs.existsSync(f)) { servidas++; return route.fulfill({ status: 200, contentType: TIPOS[path.extname(f)], body: fs.readFileSync(f) }); }
      }
      return route.continue();
    });
    const errores = [];
    page.on('pageerror', (e) => errores.push('pageerror: ' + String(e.message || e)));
    const m = { errores };
    medida.pasadas[p.clave] = m;

    // ── ① abrir el importador y pegar el CSV ───────────────────────────────────────────────────────
    await page.goto('https://yaqu.app/dashboard/#customers', { waitUntil: 'networkidle' });
    await page.waitForFunction(() => typeof window.abrirImportadorVistaPrevia === 'function', null, { timeout: 20000 });
    await page.evaluate(() => window.abrirImportadorVistaPrevia());
    await page.fill('#imp-pegar', CSV);
    await page.click('#imp-seguir');
    await page.waitForSelector('.imp-rol', { timeout: 20000 });
    await page.waitForTimeout(500);
    m.desbordaPagina = await page.evaluate(() => document.scrollingElement.scrollWidth > innerWidth);
    await page.screenshot({ path: path.join(OUT, `${p.clave}-1-vista-previa.png`) });

    // ── ② las marcas ─────────────────────────────────────────────────────────────────────────────
    m.marcas = await page.evaluate(leerMarcas);
    await page.evaluate(() => { const x = document.querySelector('[data-deducida-col="1"]') || document.querySelector('[data-nota-col="1"]'); if (x) x.scrollIntoView({ block: 'center', inline: 'start' }); });
    await page.waitForTimeout(300);
    await page.screenshot({ path: path.join(OUT, `${p.clave}-2-columnas-adivinadas.png`) });

    // ── ③ cambiar «Pobl.» a mano ─────────────────────────────────────────────────────────────────
    await page.selectOption('.imp-rol[data-col="3"]', 'provincia');
    await page.waitForTimeout(800);
    m.trasCambiar = await page.evaluate(leerMarcas);
    await page.evaluate(() => { const x = document.querySelector('.imp-rol[data-col="3"]'); if (x) x.scrollIntoView({ block: 'center', inline: 'center' }); });
    await page.waitForTimeout(300);
    await page.screenshot({ path: path.join(OUT, `${p.clave}-3-tras-cambiar-pobl.png`) });

    // ── ④ un título con marcado, solo con el front de la rama ────────────────────────────────────
    if (ARBOL) {
      await page.click('#imp-otro');
      retocarLaProxima = true;
      await page.fill('#imp-pegar', CSV);
      await page.click('#imp-seguir');
      await page.waitForSelector('[data-deducida-col="2"]', { timeout: 20000 });
      m.tituloRaro = await page.evaluate(() => { const x = document.querySelector('[data-deducida-col="2"]'); return { texto: x.textContent, hijos: x.children.length }; });
      await page.evaluate(() => document.querySelector('[data-deducida-col="2"]').scrollIntoView({ block: 'center', inline: 'center' }));
      await page.waitForTimeout(300);
      await page.screenshot({ path: path.join(OUT, `${p.clave}-4-titulo-con-marcado.png`) });
    }
    await ctx.close();
  }
} finally {
  await browser.close();
}
Object.assign(medida, { abortadas, cualesAbortadas: [...cualesAbortadas], servidas, analizadasEnLocal: analizadas });
fs.writeFileSync(path.join(OUT, `medida-${medida.modo}.json`), JSON.stringify(medida, null, 2));
console.log(JSON.stringify({ modo: medida.modo, abortadas, cualesAbortadas: medida.cualesAbortadas, servidas, analizadasEnLocal: analizadas }));
