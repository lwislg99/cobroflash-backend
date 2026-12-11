// SCRUM-2041 · banco de navegador: fotos, galería y peso, en yaqu.app con la cuenta QA.
//
// Abre yaqu.app con la cuenta QA (merchant 46; NUNCA la 47). La cookie sale de
// `C:/Users/Admin/.yaqu-qa-sesion.txt` (la deja `node scripts/qa/sesion-panel.mjs login …`, fuera del
// repo) y no se imprime. `--arbol <carpeta>` sirve `public/dashboard/{js,css}/*` de esa carpeta (el
// «después»); sin él, lo que sirve producción (el «antes»). Chrome SIN `--force-color-profile=srgb`.
//
// Qué hace, en 390 y 1280:
//   ① la ficha del PARTE <parteId> (borrador): lee el input de la foto EJECUTADO (capture, accept), le
//      da una foto de 16 MP (4624×3468, generada aquí: ni una foto privada ni de cliente), mide lo que
//      VIAJA en el POST y lo que el servidor devuelve después en `GET /admin/attachments/:id`, captura
//      la sección con la miniatura, y la QUITA (DELETE de la misma ruta: no deja residuo).
//   ② la pestaña «Fotos» del trabajo <jobId>: lee su input ejecutado y captura.
// Escribe SOLO en `POST /admin/partes/<parteId>/fotos` y `DELETE /admin/partes/<parteId>/fotos/:id`;
// cualquier otra escritura se ABORTA y se cuenta. No emite, no cobra, no manda WhatsApp.
//
// Uso: node banco-fotos-galeria-y-peso.mjs <salida> <parteId> <jobId> [--arbol <carpeta>]
import { createRequire } from 'node:module';
import fs from 'node:fs';
import path from 'node:path';

const require = createRequire('C:/Users/Admin/AppData/Local/npm-cache/_npx/e41f203b7505f1fb/node_modules/');
const { chromium } = require('playwright-core');

const OUT = process.argv[2];
const PARTE = Number(process.argv[3]);
const JOB = Number(process.argv[4]);
const iArbol = process.argv.indexOf('--arbol');
const ARBOL = iArbol > 0 ? process.argv[iArbol + 1] : null;
if (!OUT || !Number.isInteger(PARTE) || !Number.isInteger(JOB)) {
  console.error('uso: node banco-fotos-galeria-y-peso.mjs <salida> <parteId> <jobId> [--arbol <carpeta>]');
  process.exit(3);
}
if (ARBOL && !fs.existsSync(path.join(ARBOL, 'public/dashboard/js/parteFotos.js'))) { console.error('el árbol no tiene public/dashboard'); process.exit(3); }
fs.mkdirSync(OUT, { recursive: true });
const cookie = fs.readFileSync('C:/Users/Admin/.yaqu-qa-sesion.txt', 'utf8').trim().replace(/^pf_session=/, '').split(';')[0];
const TIPOS = { '.js': 'application/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8' };
const ESCRITURA_PERMITIDA = new RegExp(`^(POST /admin/partes/${PARTE}/fotos|DELETE /admin/partes/${PARTE}/fotos/\\d+)$`);

const PASADAS = [
  { clave: '390', w: 390, h: 844, movil: true },
  { clave: '1280', w: 1280, h: 800, movil: false },
];
const medida = { modo: ARBOL ? 'despues' : 'antes', arbol: ARBOL, cuando: new Date().toISOString(), parte: PARTE, job: JOB, pasadas: {} };
const abortadas = new Set();
let servidas = 0;

const leerInput = (page, sel) => page.evaluate((s) => {
  const i = document.querySelector(s);
  return i ? { existe: true, capture: i.getAttribute('capture'), accept: i.getAttribute('accept'), tipo: i.type } : { existe: false };
}, sel);

const browser = await chromium.launch({ ignoreDefaultArgs: ['--force-color-profile=srgb'] });
try {
  for (const p of PASADAS) {
    const ctx = await browser.newContext({
      viewport: { width: p.w, height: p.h }, deviceScaleFactor: p.movil ? 2 : 1, isMobile: p.movil, hasTouch: p.movil,
      serviceWorkers: 'block', locale: 'es-ES', timezoneId: 'Europe/Madrid',
    });
    await ctx.addCookies([{ name: 'pf_session', value: cookie, domain: 'yaqu.app', path: '/', secure: true, httpOnly: true }]);
    const page = await ctx.newPage();
    const m = { errores: [], posts: [] };
    medida.pasadas[p.clave] = m;
    page.on('pageerror', (e) => m.errores.push('pageerror: ' + String(e.message || e)));
    await page.route('**/*', async (route) => {
      const req = route.request();
      const u = new URL(req.url());
      if (req.method() !== 'GET') {
        const firma = `${req.method()} ${u.pathname}`;
        if (u.hostname !== 'yaqu.app' || !ESCRITURA_PERMITIDA.test(firma)) { abortadas.add(firma); return route.abort(); }
        if (req.method() === 'POST') {
          const cuerpo = req.postData() || '';
          let data = '';
          try { data = JSON.parse(cuerpo).data || ''; } catch { /* no es JSON */ }
          m.posts.push({ ruta: u.pathname, bytesCuerpo: Buffer.byteLength(cuerpo), kbImagen: Math.round(((data.length - data.indexOf(',') - 1) * 3) / 4 / 1024), mime: (/^data:([^;,]+)/.exec(data) || [])[1] || null });
        }
        return route.continue();
      }
      if (ARBOL && u.hostname === 'yaqu.app' && /^\/dashboard\/(js|css)\/[\w.-]+\.(js|css)$/.test(u.pathname)) {
        const f = path.join(ARBOL, 'public', u.pathname);
        if (fs.existsSync(f)) { servidas++; return route.fulfill({ status: 200, contentType: TIPOS[path.extname(f)], body: fs.readFileSync(f) }); }
      }
      return route.continue();
    });

    // ── ① EL PARTE ─────────────────────────────────────────────────────────────────────────
    await page.goto('https://yaqu.app/dashboard/', { waitUntil: 'networkidle' });
    await page.waitForFunction(() => typeof window.renderAppView === 'function', null, { timeout: 20000 });
    await page.evaluate((id) => window.renderAppView('parte-detail', { parteId: id }), PARTE);
    await page.waitForSelector('[data-parte-fotos="1"]', { timeout: 20000 });
    m.inputParte = await leerInput(page, '[data-parte-foto-fichero="1"]');
    const antes = await page.evaluate(() => document.querySelectorAll('[data-parte-fotos="1"] [data-parte-foto]').length);

    // Una foto de 16 MP con grano (pesa como una de móvil), hecha en el propio navegador.
    const b64 = await page.evaluate(async () => {
      const c = document.createElement('canvas'); c.width = 4624; c.height = 3468;
      const x = c.getContext('2d');
      const g = x.createLinearGradient(0, 0, 4624, 3468); g.addColorStop(0, '#8aa4b8'); g.addColorStop(1, '#c9b28f');
      x.fillStyle = g; x.fillRect(0, 0, 4624, 3468);
      const img = x.getImageData(0, 0, 4624, 3468), d = img.data; let s = 11;
      for (let i = 0; i < d.length; i += 4) { s = (s * 16807) % 2147483647; const n = (s / 2147483647 - 0.5) * 40; d[i] += n; d[i + 1] += n; d[i + 2] += n; }
      x.putImageData(img, 0, 0);
      x.fillStyle = '#333'; x.font = 'bold 260px sans-serif'; x.fillText('SCRUM-2041 · QA', 300, 1800);
      const blob = await new Promise((ok) => c.toBlob(ok, 'image/jpeg', 0.92));
      const buf = new Uint8Array(await blob.arrayBuffer()); let bin = '';
      for (let i = 0; i < buf.length; i += 0x8000) bin += String.fromCharCode.apply(null, buf.subarray(i, i + 0x8000));
      return btoa(bin);
    });
    const buffer = Buffer.from(b64, 'base64');
    m.fotoElegida = { kb: Math.round(buffer.length / 1024), dims: '4624x3468' };
    const respuesta = page.waitForResponse((r) => r.request().method() === 'POST' && new URL(r.url()).pathname === `/admin/partes/${PARTE}/fotos`, { timeout: 30000 });
    await page.setInputFiles('[data-parte-foto-fichero="1"]', { name: 'IMG_16MP.jpg', mimeType: 'image/jpeg', buffer });
    const r = await respuesta;
    m.respuestaPost = { status: r.status() };
    let nuevaId = null;
    try { const j = await r.json(); nuevaId = j && (j.attachmentId ?? j.id ?? null); } catch { /* sin cuerpo */ }
    m.nuevaId = nuevaId;
    await page.waitForFunction((n) => document.querySelectorAll('[data-parte-fotos="1"] [data-parte-foto]').length > n, antes, { timeout: 20000 });
    m.miniaturas = { antes, despues: await page.evaluate(() => document.querySelectorAll('[data-parte-fotos="1"] [data-parte-foto]').length) };
    if (nuevaId) {
      m.guardada = await page.evaluate(async (id) => {
        const res = await fetch('/admin/attachments/' + id, { credentials: 'include' });
        const b = await res.blob();
        const bm = await createImageBitmap(b); const dims = bm.width + 'x' + bm.height; bm.close();
        return { status: res.status, tipo: res.headers.get('content-type'), kb: Math.round(b.size / 1024), dims };
      }, nuevaId);
    }
    m.avisoVisible = await page.evaluate(() => { const a = document.querySelector('[data-parte-fotos-aviso="1"]'); return a && !a.hidden ? a.textContent : null; });
    await page.evaluate(() => document.querySelector('[data-parte-fotos="1"]').scrollIntoView({ block: 'start' }));
    await page.waitForTimeout(800);
    await page.screenshot({ path: path.join(OUT, `${p.clave}-1-parte-fotos.png`) });

    // Se QUITA la foto de prueba, por su ruta (la misma que «Quitar»): no queda residuo en +qa.
    if (nuevaId) {
      // Con el `apiRequest` del propio panel: lleva las cabeceras que el servidor pide a un DELETE.
      m.quitada = await page.evaluate(async ([parte, id]) => {
        try { await window.apiRequest(`/admin/partes/${parte}/fotos/${id}`, { method: 'DELETE' }); return 'ok'; } catch (e) { return 'fallo: ' + (e && (e.status || e.message)); }
      }, [PARTE, nuevaId]);
    }

    // ── ② LA PESTAÑA «FOTOS» DEL TRABAJO ─────────────────────────────────────────────────────
    await page.evaluate((id) => window.renderAppView('jobs-detail', { jobId: id }), JOB);
    // La sección es un panel de pestañas (SCRUM-1768): existe oculta hasta que se pulsa su pestaña.
    await page.waitForSelector('.detail-section[data-seccion="fotos"]', { state: 'attached', timeout: 20000 });
    m.pestana = await page.evaluate(() => {
      const panel = document.querySelector('.detail-section[data-seccion="fotos"]');
      const b = panel && document.getElementById(panel.getAttribute('aria-labelledby'));
      if (b) b.click();
      return { pulsada: !!b, panelVisible: !!panel && !panel.hidden };
    });
    await page.waitForTimeout(1200);
    m.inputTrabajo = await leerInput(page, '[data-trabajo-foto-fichero="1"]');
    await page.screenshot({ path: path.join(OUT, `${p.clave}-2-trabajo-fotos.png`) });
    m.paginaDesborda = await page.evaluate(() => document.scrollingElement.scrollWidth > innerWidth);
    await ctx.close();
  }
} finally {
  await browser.close();
}
medida.servidasDelArbol = servidas;
medida.escriturasAbortadas = [...abortadas];
fs.writeFileSync(path.join(OUT, 'medida.json'), JSON.stringify(medida, null, 2));
console.log(JSON.stringify(medida, null, 2));
