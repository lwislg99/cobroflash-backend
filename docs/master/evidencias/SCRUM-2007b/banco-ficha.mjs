// SCRUM-2007b · BANCO de la ficha del trabajo: el MISMO para el «antes» y el «después».
//
// Abre yaqu.app con la cuenta QA (merchant 46; NUNCA la 47), entra en la PRIMERA fila de la lista de
// Trabajos y mide la ficha. La cookie sale de `C:/Users/Admin/.yaqu-qa-sesion.txt` (la deja
// `scripts/qa/sesion-panel.mjs login`) y no se imprime. serviceWorkers:'block'.
//
// 🔴 EN PRODUCCIÓN NO SE BORRA NADA. Todo lo que no es GET se ABORTA y se cuenta, salvo el
// `DELETE /admin/jobs/:id`, que se CONTESTA AQUÍ MISMO, en el navegador, con la respuesta del contrato
// (docs/master/SCRUM-2007.md): la petición no sale de la máquina. Se cuenta como «simulada».
//
// Lo que cambia entre «antes» y «después» es SOLO de dónde salen las piezas que toca el ticket:
// `--arbol <carpeta>` sirve `jobDetailView.js`, `jobActionsRegistry.js` y `styles.css` de esa carpeta.
// Sin `--arbol`, todo es lo publicado (el «antes»).
//
// Uso: node banco-ficha.mjs <carpeta-salida> [--arbol <carpeta-con-public>]
//
// Mide en tres pasadas (390 móvil · 1280 · 390 con movimiento reducido): desborde horizontal de la
// página, de la hoja del «⋯», del modal y del aviso; errores de página y de consola; qué ofrece el «⋯».
// En el «después», además: la confirmación (T4), «Cancelar» (no manda nada), el 409 (T5 + lista) y el
// 204 (vuelve a la lista de Trabajos).
import { createRequire } from 'node:module';
import fs from 'node:fs';
import path from 'node:path';

const require = createRequire('C:/Users/Admin/AppData/Local/npm-cache/_npx/e41f203b7505f1fb/node_modules/');
const { chromium } = require('playwright-core');

const OUT = process.argv[2];
const iArbol = process.argv.indexOf('--arbol');
const ARBOL = iArbol > 0 ? process.argv[iArbol + 1] : null;
if (!OUT) { console.error('uso: node banco-ficha.mjs <carpeta-salida> [--arbol <carpeta-con-public>]'); process.exit(3); }
const PIEZAS = ARBOL ? {
  '/dashboard/js/jobDetailView.js': [path.join(ARBOL, 'public/dashboard/js/jobDetailView.js'), 'application/javascript; charset=utf-8'],
  '/dashboard/js/jobActionsRegistry.js': [path.join(ARBOL, 'public/dashboard/js/jobActionsRegistry.js'), 'application/javascript; charset=utf-8'],
  '/dashboard/css/styles.css': [path.join(ARBOL, 'public/dashboard/css/styles.css'), 'text/css; charset=utf-8'],
} : {};
for (const [, [f]] of Object.entries(PIEZAS)) if (!fs.existsSync(f)) { console.error('falta ' + f); process.exit(3); }
fs.mkdirSync(OUT, { recursive: true });
const cookie = fs.readFileSync('C:/Users/Admin/.yaqu-qa-sesion.txt', 'utf8').trim().replace(/^pf_session=/, '').split(';')[0];

const T3 = 'Eliminar trabajo';
const T5 = 'Este trabajo ya tiene documentos y no se puede eliminar. Puedes archivarlo.';
const PASADAS = [
  { clave: '390', w: 390, h: 844, movil: true, reducido: false },
  { clave: '1280', w: 1280, h: 800, movil: false, reducido: false },
  { clave: '390-reducido', w: 390, h: 844, movil: true, reducido: true },
];

/** Desbordes: la página, y cada caja que se le pase (por selector) contra el viewport y contra sí misma. */
function medirDesbordes(selectores) {
  const se = document.scrollingElement;
  const out = { vw: innerWidth, paginaAncho: se.scrollWidth, paginaDesborda: se.scrollWidth > innerWidth, cajas: {} };
  for (const sel of selectores) {
    const e = document.querySelector(sel);
    if (!e) { out.cajas[sel] = null; continue; }
    const r = e.getBoundingClientRect();
    // Hijos que se salen de la caja por la derecha (texto cortado, botón fuera).
    const hijosFuera = [...e.querySelectorAll('*')].filter((h) => {
      const q = h.getBoundingClientRect();
      return q.width > 0 && (q.right > r.right + 0.5 || q.left < r.left - 0.5);
    }).map((h) => `${h.tagName.toLowerCase()}.${String(h.className || '').split(' ')[0]}`).slice(0, 5);
    out.cajas[sel] = {
      x: Math.round(r.left), ancho: Math.round(r.width), alto: Math.round(r.height),
      dentroDelViewport: r.left >= -0.5 && r.right <= innerWidth + 0.5,
      scrollPropio: e.scrollWidth > e.clientWidth + 1,
      hijosFuera,
    };
  }
  return out;
}

const botonesVisibles = (raiz) => [...(raiz || document).querySelectorAll('button')]
  .filter((b) => b.offsetParent || b.getClientRects().length)
  .map((b) => { const r = b.getBoundingClientRect(); return { t: (b.textContent || '').trim() || b.getAttribute('aria-label'), w: Math.round(r.width), h: Math.round(r.height), disabled: b.disabled }; });

const medida = { modo: ARBOL ? 'despues' : 'antes', url: 'https://yaqu.app/dashboard/#jobs', arbol: ARBOL, cuando: new Date().toISOString(), pasadas: {} };
const browser = await chromium.launch();
let abortadas = 0;
let servidas = 0;
const simuladas = [];

/** Abre la ficha de la PRIMERA fila de la lista. Devuelve el título del trabajo. */
async function abrirFicha(page) {
  await page.goto('https://yaqu.app/dashboard/#jobs', { waitUntil: 'networkidle' });
  await page.waitForSelector('tr.jobs-fila', { timeout: 20000 });
  await page.waitForTimeout(500);
  await page.evaluate(() => document.querySelector('tr.jobs-fila').click());
  await page.waitForSelector('.detail-head-acciones', { timeout: 20000 });
  await page.waitForTimeout(1200);
  return page.evaluate(() => (document.querySelector('h2')?.textContent || '').trim().slice(0, 60));
}

async function abrirOverflow(page) {
  await page.evaluate(() => document.querySelector('.detail-head-acciones .overflow-trigger')?.click());
  await page.waitForTimeout(400);
}

async function pulsarPorTexto(page, texto) {
  return page.evaluate((t) => {
    const b = [...document.querySelectorAll('button')].find((x) => (x.textContent || '').trim() === t && (x.offsetParent || x.getClientRects().length));
    if (!b) return false;
    b.click();
    return true;
  }, texto);
}

try {
  for (const p of PASADAS) {
    // Dos escenarios en el «después»: el 409 y el 204, cada uno en su contexto limpio.
    const escenarios = ARBOL ? ['409', '204'] : ['antes'];
    const m = { pasada: p, escenarios: {} };
    medida.pasadas[p.clave] = m;
    for (const esc of escenarios) {
      const ctx = await browser.newContext({
        viewport: { width: p.w, height: p.h }, deviceScaleFactor: p.movil ? 2 : 1, isMobile: p.movil, hasTouch: p.movil,
        serviceWorkers: 'block', locale: 'es-ES', timezoneId: 'Europe/Madrid', reducedMotion: p.reducido ? 'reduce' : 'no-preference',
      });
      await ctx.addCookies([{ name: 'pf_session', value: cookie, domain: 'yaqu.app', path: '/', secure: true, httpOnly: true }]);
      const page = await ctx.newPage();
      await page.route('**/*', (route) => {
        const req = route.request();
        const u = new URL(req.url());
        if (req.method() === 'DELETE' && u.hostname === 'yaqu.app' && /^\/admin\/jobs\/\d+$/.test(u.pathname)) {
          simuladas.push({ pasada: p.clave, esc, metodo: 'DELETE', ruta: u.pathname.replace(/\d+$/, ':id') });
          if (esc === '409') {
            return route.fulfill({ status: 409, contentType: 'application/json',
              body: JSON.stringify({ error: 'trabajo_con_documentos', message: T5, documentos: ['presupuesto', 'parte'] }) });
          }
          return route.fulfill({ status: 204, body: '' });
        }
        if (req.method() !== 'GET') { abortadas++; return route.abort(); }
        const pieza = u.hostname === 'yaqu.app' ? PIEZAS[u.pathname] : null;
        if (pieza) { servidas++; return route.fulfill({ status: 200, contentType: pieza[1], body: fs.readFileSync(pieza[0]) }); }
        return route.continue();
      });
      const errores = [];
      page.on('pageerror', (e) => errores.push('pageerror: ' + String(e.message || e)));
      page.on('console', (c) => { if (c.type() === 'error') errores.push('console: ' + c.text().slice(0, 200)); });
      const r = { errores };
      m.escenarios[esc] = r;
      const pre = `${p.clave}-${esc}`;

      r.trabajo = await abrirFicha(page);
      r.control = await page.evaluate(() => ({
        registro: Array.isArray(window.JOB_ACTION_REGISTRY) ? window.JOB_ACTION_REGISTRY.map((a) => a.id) : null,
        rol: window.appUserRole || null,
        reducido: matchMedia('(prefers-reduced-motion: reduce)').matches,
        movil: matchMedia('(max-width:768px)').matches,
      }));
      r.ficha = await page.evaluate(medirDesbordes, ['.detail-head-acciones']);
      await page.screenshot({ path: path.join(OUT, `${pre}-1-ficha.png`) });

      await abrirOverflow(page);
      r.overflow = await page.evaluate(() => {
        const panel = document.querySelector('.overflow-panel, .overflow-menu, [role="menu"]');
        const items = [...document.querySelectorAll('[role="menu"] button, .overflow-panel button, .overflow-menu button')]
          .map((b) => (b.textContent || '').trim());
        return { hayPanel: !!panel, items };
      });
      r.overflowDesbordes = await page.evaluate(medirDesbordes, ['[role="menu"]', '.overflow-panel', '.overflow-menu']);
      await page.screenshot({ path: path.join(OUT, `${pre}-2-menu.png`) });
      r.ofreceEliminar = r.overflow.items.includes(T3);
      if (!ARBOL) { await ctx.close(); continue; }

      // ── la confirmación (T4) ──
      r.pulsoT3 = await pulsarPorTexto(page, T3);
      await page.waitForTimeout(400);
      r.modal = await page.evaluate(() => {
        const mo = document.querySelector('.jobs-modal');
        return mo ? { titulo: mo.querySelector('.jobs-modal-titulo')?.textContent || null,
          cuerpo: (mo.querySelector('.jobs-modal-cuerpo')?.innerText || '').trim(), botones: [...mo.querySelectorAll('button')].map((b) => {
            const q = b.getBoundingClientRect(); return { t: b.textContent.trim(), w: Math.round(q.width), h: Math.round(q.height), clase: b.className };
          }) } : null;
      });
      r.modalDesbordes = await page.evaluate(medirDesbordes, ['.jobs-modal']);
      await page.screenshot({ path: path.join(OUT, `${pre}-3-confirmacion.png`) });

      // «Cancelar» no manda nada: se cuenta lo simulado antes y después.
      const antesCancelar = simuladas.length;
      r.pulsoCancelar = await pulsarPorTexto(page, 'Cancelar');
      await page.waitForTimeout(300);
      r.cancelarMandoAlgo = simuladas.length !== antesCancelar;
      r.modalTrasCancelar = await page.evaluate(() => !!document.querySelector('.jobs-modal'));

      // Y ahora de verdad (contra la respuesta simulada).
      await abrirOverflow(page);
      await pulsarPorTexto(page, T3);
      await page.waitForTimeout(300);
      r.pulsoEliminar = await page.evaluate(() => {
        const b = document.querySelector('.jobs-modal [data-eliminar-trabajo="confirmar"]');
        if (!b) return false; b.click(); return true;
      });
      await page.waitForTimeout(1500);
      if (esc === '409') {
        r.aviso = await page.evaluate(() => {
          const a = document.querySelector('[data-eliminar-trabajo="bloqueado"]');
          return a ? { texto: a.querySelector('p')?.textContent || null, items: [...a.querySelectorAll('li')].map((l) => l.textContent),
            enPantalla: (() => { const q = a.getBoundingClientRect(); return q.top >= 0 && q.bottom <= innerHeight; })() } : null;
        });
        r.avisoDesbordes = await page.evaluate(medirDesbordes, ['[data-eliminar-trabajo="bloqueado"]']);
        r.botonTrasEl409 = await page.evaluate((t) => {
          const b = [...document.querySelectorAll('button')].find((x) => (x.textContent || '').trim() === t);
          return b ? { disabled: b.disabled } : null;
        }, T3);
        r.sigueEnLaFicha = await page.evaluate(() => !!document.querySelector('.detail-head-acciones'));
        await page.screenshot({ path: path.join(OUT, `${pre}-4-aviso-409.png`) });
      } else {
        r.trasEl204 = await page.evaluate(() => ({
          titulo: (document.getElementById('view-title')?.textContent || '').trim(),
          enLaLista: !!document.querySelector('tr.jobs-fila, .jobs-vacio-filtro'),
          enLaFicha: !!document.querySelector('.detail-head-acciones'),
        }));
        await page.screenshot({ path: path.join(OUT, `${pre}-4-lista-tras-204.png`) });
      }
      await ctx.close();
    }
  }
} finally {
  await browser.close();
}
medida.abortadas = abortadas;
medida.simuladas = simuladas;
medida.piezasServidasDelArbol = servidas;
fs.writeFileSync(path.join(OUT, 'medida.json'), JSON.stringify(medida, null, 2));
console.log(`hecho (${medida.modo}) · no-GET abortadas: ${abortadas} · DELETE simulados: ${simuladas.length} · piezas del árbol: ${servidas}`);
for (const [clave, m] of Object.entries(medida.pasadas)) {
  for (const [esc, r] of Object.entries(m.escenarios)) {
    const desb = [r.ficha, r.overflowDesbordes, r.modalDesbordes, r.avisoDesbordes].filter(Boolean)
      .map((d) => (d.paginaDesborda ? 1 : 0) + Object.values(d.cajas).filter((c) => c && (!c.dentroDelViewport || c.scrollPropio || c.hijosFuera.length)).length)
      .reduce((a, b) => a + b, 0);
    console.log(`${clave}/${esc}: trabajo «${r.trabajo}» · rol ${r.control.rol} · reducido ${r.control.reducido} · ⋯ ofrece «${T3}»: ${r.ofreceEliminar} · desbordes ${desb} · errores ${r.errores.length}`
      + (r.modal ? ` · modal «${r.modal.titulo}» botones ${r.modal.botones.map((b) => `${b.t}[${b.w}x${b.h}]`).join(' ')} · cancelar mandó algo: ${r.cancelarMandoAlgo}` : '')
      + (r.aviso ? ` · aviso «${r.aviso.texto}» ${JSON.stringify(r.aviso.items)} · botón tras 409 ${JSON.stringify(r.botonTrasEl409)}` : '')
      + (r.trasEl204 ? ` · tras 204 ${JSON.stringify(r.trasEl204)}` : ''));
  }
}
