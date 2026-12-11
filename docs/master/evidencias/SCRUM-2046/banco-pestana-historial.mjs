// SCRUM-2046 c · banco de navegador: la pestaña «Historial» de la ficha del trabajo, a 390 y 1280.
//
// Abre yaqu.app con la cuenta QA (merchant 46; NUNCA la 47). La cookie sale de
// `C:/Users/Admin/.yaqu-qa-sesion.txt` (la deja `node scripts/qa/sesion-panel.mjs login …`, fuera del
// repo) y no se imprime. Sirve el dashboard de `<arbol>` (index.html, js y css) sobre los datos reales de
// esa cuenta. Chrome SIN `--force-color-profile=srgb` (nunca-mas.md §5).
//
// ⚠️ LO QUE ESTE BANCO NO PRUEBA: la ruta `GET /admin/jobs/:id/historial` va DOBLADA, porque al escribirlo
// no estaba desplegada. Mide la pantalla, no el servidor. `--real` quita el doble: es la pasada que toca
// después del despliegue.
//
// NO ESCRIBE NADA: cualquier petición que no sea GET se aborta y se cuenta.
//
// Uso: node banco-pestana-historial.mjs <salida> <jobId> <arbol> [--real]
import { createRequire } from 'node:module';
import fs from 'node:fs';
import path from 'node:path';

const require = createRequire('C:/Users/Admin/AppData/Local/npm-cache/_npx/e41f203b7505f1fb/node_modules/');
const { chromium } = require('playwright-core');

const [OUT, jobTxt, ARBOL] = process.argv.slice(2);
const JOB = Number(jobTxt);
const REAL = process.argv.includes('--real');
if (!OUT || !Number.isInteger(JOB) || !ARBOL || !fs.existsSync(path.join(ARBOL, 'public/dashboard/js/jobHistorial.js'))) {
  console.error('uso: node banco-pestana-historial.mjs <salida> <jobId> <arbol> [--real]');
  process.exit(3);
}
fs.mkdirSync(OUT, { recursive: true });
const cookie = fs.readFileSync('C:/Users/Admin/.yaqu-qa-sesion.txt', 'utf8').trim().replace(/^pf_session=/, '').split(';')[0];
const TIPOS = { '.js': 'application/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8' };

const JEFE = { teamMemberId: null, nombre: 'Instalaciones y Reformas Integrales Hermanos Fernández de Córdoba S.L.' };
const ANA = { id: 1, nombre: 'Ana' };
const LUIS = { id: 2, nombre: 'Luis Miguel Rodríguez' };
const EVA = { id: 3, nombre: 'Eva' };
const c = (id, fecha, accion, antes, despues, quien = JEFE) => ({ tipo: 'cambio', id, fecha, quien, accion, antes, despues });
const LLENO = { movimientos: [
  c(9, '2026-12-11T18:40:00.000Z', 'trabajo_estado_cambiado', 'en_curso', 'terminado', { teamMemberId: 2, nombre: LUIS.nombre }),
  c(8, '2026-12-11T18:31:00.000Z', 'trabajo_asignacion_cambiada', [ANA], [LUIS]),
  c(7, '2026-12-10T09:12:00.000Z', 'trabajo_asignacion_cambiada', [LUIS], [ANA, EVA]),
  c(6, '2026-12-09T07:55:00.000Z', 'trabajo_empezado', 'agendado', 'en_curso', { teamMemberId: 1, nombre: 'Ana' }),
  c(5, '2026-12-05T16:20:00.000Z', 'trabajo_cita_cambiada', null, '2026-12-09T08:00:00.000Z'),
  c(4, '2026-12-05T16:20:00.000Z', 'trabajo_estado_cambiado', 'pendiente_agendar', 'agendado'),
  c(3, '2026-12-04T10:00:00.000Z', 'trabajo_cita_cambiada', '2026-12-06T08:00:00.000Z', null),
  c(1, '2026-12-01T08:03:00.000Z', 'trabajo_creado', null, null),
] };
const CASOS = REAL
  ? [{ clave: 'real', filas: null }]
  : [
    { clave: 'lleno', respuesta: LLENO, filas: 7 }, // 8 movimientos; «Por hacer → Por hacer» no se pinta
    { clave: 'vacio', respuesta: { movimientos: [] }, filas: 0 },
    { clave: 'fallo', estado: 500, filas: 0 },
  ];
const PASADAS = [
  { clave: '390', w: 390, h: 844, movil: true },
  { clave: '1280', w: 1280, h: 800, movil: false },
];
const medida = { real: REAL, cuando: new Date().toISOString(), job: JOB, pasadas: {} };
const abortadas = new Set();
const fallos = [];
let servidas = 0;

const browser = await chromium.launch({ ignoreDefaultArgs: ['--force-color-profile=srgb'] });
try {
  for (const p of PASADAS) for (const caso of CASOS) {
    const nombre = `${caso.clave}-${p.clave}`;
    const ctx = await browser.newContext({
      viewport: { width: p.w, height: p.h }, deviceScaleFactor: p.movil ? 2 : 1, isMobile: p.movil, hasTouch: p.movil,
      serviceWorkers: 'block', locale: 'es-ES', timezoneId: 'Europe/Madrid',
    });
    await ctx.addCookies([{ name: 'pf_session', value: cookie, domain: 'yaqu.app', path: '/', secure: true, httpOnly: true }]);
    const page = await ctx.newPage();
    const errores = [];
    page.on('pageerror', (e) => errores.push(String(e.message || e)));
    await page.route('**/*', async (route) => {
      const req = route.request();
      const u = new URL(req.url());
      if (req.method() !== 'GET') { abortadas.add(`${req.method()} ${u.pathname}`); return route.abort(); }
      if (u.hostname !== 'yaqu.app') return route.continue();
      if (!REAL && u.pathname === `/admin/jobs/${JOB}/historial`) {
        return route.fulfill({ status: caso.estado || 200, contentType: 'application/json', body: JSON.stringify(caso.respuesta || { error: 'internal_error' }) });
      }
      const rel = /^\/dashboard\/?$/.test(u.pathname) ? '/dashboard/index.html' : u.pathname;
      if (rel === '/dashboard/index.html' || /^\/dashboard\/(js|css)\/[\w.-]+\.(js|css)$/.test(rel)) {
        const f = path.join(ARBOL, 'public', rel);
        if (fs.existsSync(f)) { servidas++; return route.fulfill({ status: 200, contentType: TIPOS[path.extname(f)] || 'text/html; charset=utf-8', body: fs.readFileSync(f) }); }
      }
      return route.continue();
    });

    await page.goto('https://yaqu.app/dashboard/', { waitUntil: 'networkidle' });
    await page.waitForFunction(() => typeof window.renderAppView === 'function', null, { timeout: 20000 });
    await page.evaluate((id) => window.renderAppView('jobs-detail', { jobId: id }), JOB);
    await page.waitForSelector('[data-seccion="historial"]', { state: 'attached', timeout: 20000 });
    const antes = await page.evaluate(() => document.querySelector('[data-seccion="historial"]').hidden);
    const pestana = page.getByRole('tab', { name: 'Historial', exact: true });
    await pestana.click();
    await page.waitForTimeout(400);
    const m = await page.evaluate(() => {
      const s = document.querySelector('[data-seccion="historial"]');
      const t = [...document.querySelectorAll('[role="tab"]')];
      const mia = t.find((x) => x.textContent.trim() === 'Historial');
      const caja = mia.getBoundingClientRect();
      const filas = [...s.querySelectorAll('.trabajo-historial__fila')];
      return {
        pestanas: t.map((x) => x.textContent.trim()),
        pestanaAlto: Math.round(caja.height), pestanaAncho: Math.round(caja.width),
        elegida: mia.getAttribute('aria-selected'), visible: !s.hidden && s.getBoundingClientRect().height > 0,
        visibles: [...document.querySelectorAll('[role="tabpanel"]')].filter((x) => !x.hidden).length,
        filas: filas.map((f) => [...f.querySelectorAll('p')].map((x) => x.textContent).join(' / ') + ' · ' + f.querySelector('time').textContent),
        fechaDebajo: filas.map((f) => f.querySelector('time').getBoundingClientRect().top >= f.querySelector('.trabajo-historial__que').getBoundingClientRect().bottom - 1),
        texto: s.innerText.trim(),
        desborda: document.documentElement.scrollWidth - document.documentElement.clientWidth,
        filaDesborda: filas.some((f) => f.scrollWidth > f.clientWidth + 1),
      };
    });
    Object.assign(m, { ocultaAlAbrir: antes, errores });
    medida.pasadas[nombre] = m;
    const exige = (ok, que) => { if (!ok) fallos.push(`${nombre}: ${que}`); };
    exige(antes === true, 'la pestaña no nace cerrada');
    exige(m.elegida === 'true' && m.visible && m.visibles === 1, 'al pulsarla no queda ella sola a la vista');
    exige(m.pestanaAlto >= 44, `la pestaña mide ${m.pestanaAlto} px de alto`);
    exige(m.desborda <= 0 && !m.filaDesborda, 'hay desplazamiento horizontal');
    exige(errores.length === 0, `errores de página: ${errores.join(' | ')}`);
    if (caso.filas !== null) exige(m.filas.length === caso.filas, `${m.filas.length} filas, se esperaban ${caso.filas}`);
    if (caso.clave === 'vacio') exige(m.texto.includes('Aún no hay cambios apuntados en este trabajo.'), 'no dice el vacío');
    if (caso.clave === 'fallo') exige(m.texto.includes('No se pudo cargar el historial.') && !m.texto.includes('Aún no hay'), 'no dice el fallo');
    await page.evaluate(() => window.scrollTo(0, 0)); // la cabecera fija taparía media captura
    await page.screenshot({ path: path.join(OUT, `${nombre}.png`), fullPage: true });
    await ctx.close();
  }
} finally {
  await browser.close();
}
medida.servidasDelArbol = servidas;
medida.escriturasAbortadas = [...abortadas];
medida.fallos = fallos;
if (!servidas) fallos.push('CIEGO: no se sirvió ni un fichero del árbol');
fs.writeFileSync(path.join(OUT, 'medida.json'), JSON.stringify(medida, null, 2));
console.log(JSON.stringify(medida, null, 1));
process.exit(fallos.length ? 1 : 0);
