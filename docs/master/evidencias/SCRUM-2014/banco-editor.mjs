// SCRUM-2014 Pieza 2 · BANCO de navegador de la «Factura del trabajo» con el editor. El MISMO para «antes» y «después».
//
// Abre yaqu.app con la cuenta QA (merchant 46; NUNCA la 47) en la ficha de un trabajo, pestaña «Facturas» →
// «Factura del trabajo», elige lo primero que se pueda elegir y mide. La cookie sale de
// `C:/Users/Admin/.yaqu-qa-sesion.txt` y no se imprime. serviceWorkers:'block'.
//
// 🔴 EN PRODUCCIÓN NO SE EMITE NADA (y +qa/46 está en modo fiscal, SCRUM-2035). Todo lo que no es GET se
// ABORTA y se cuenta, salvo `POST /admin/jobs/:id/facturar`, que se CONTESTA AQUÍ, en el navegador, con una
// respuesta del contrato (docs/master/SCRUM-2014.md, «Pieza 2 · SERVIDOR»): la petición no sale de la máquina.
// Se cuenta como «simulada» y se guarda el CUERPO que la pantalla quiso mandar.
//
// Lo que cambia entre «antes» y «después» es SOLO de dónde salen las piezas que toca el ticket:
// `--arbol <carpeta>` sirve `presupuestoDelTrabajo.js`, `quotesView.js` y `jobDetailView.js` de esa carpeta.
//
// Uso: node banco-editor.mjs <carpeta-salida> <jobId> [--arbol <carpeta-con-public>]
// Escenarios del «después»: 201 (emite → a la factura), cruce (409 trabajo_algo_ya_facturado → R21 + T3
// recarga) y otro (409 cliente_distinto_del_trabajo → aviso de siempre; luego T3 sin cruce).
import { createRequire } from 'node:module';
import fs from 'node:fs';
import path from 'node:path';

const require = createRequire('C:/Users/Admin/AppData/Local/npm-cache/_npx/e41f203b7505f1fb/node_modules/');
const { chromium } = require('playwright-core');

const OUT = process.argv[2];
const JOB = Number(process.argv[3]);
const iArbol = process.argv.indexOf('--arbol');
const ARBOL = iArbol > 0 ? process.argv[iArbol + 1] : null;
if (!OUT || !Number.isInteger(JOB)) { console.error('uso: node banco-editor.mjs <salida> <jobId> [--arbol <carpeta>]'); process.exit(3); }
const JS = 'application/javascript; charset=utf-8';
const PIEZAS = ARBOL ? Object.fromEntries(['presupuestoDelTrabajo.js', 'quotesView.js', 'jobDetailView.js']
  .map((f) => [`/dashboard/js/${f}`, [path.join(ARBOL, 'public/dashboard/js', f), JS]])) : {};
for (const [, [f]] of Object.entries(PIEZAS)) if (!fs.existsSync(f)) { console.error('falta ' + f); process.exit(3); }
fs.mkdirSync(OUT, { recursive: true });
const cookie = fs.readFileSync('C:/Users/Admin/.yaqu-qa-sesion.txt', 'utf8').trim().replace(/^pf_session=/, '').split(';')[0];

const PASADAS = [
  { clave: '390', w: 390, h: 844, movil: true },
  { clave: '1280', w: 1280, h: 800, movil: false },
];

function medirDesbordes(selectores) {
  const se = document.scrollingElement;
  const out = { vw: innerWidth, paginaAncho: se.scrollWidth, paginaDesborda: se.scrollWidth > innerWidth, cajas: {} };
  for (const sel of selectores) {
    const e = document.querySelector(sel);
    if (!e) { out.cajas[sel] = null; continue; }
    const r = e.getBoundingClientRect();
    const hijosFuera = [...e.querySelectorAll('*')].filter((h) => {
      const q = h.getBoundingClientRect();
      return q.width > 0 && (q.right > r.right + 0.5 || q.left < r.left - 0.5);
    }).map((h) => `${h.tagName.toLowerCase()}.${String(h.className || '').split(' ')[0]}`).slice(0, 5);
    out.cajas[sel] = { x: Math.round(r.left), y: Math.round(r.top), ancho: Math.round(r.width), alto: Math.round(r.height),
      dentroDelViewport: r.left >= -0.5 && r.right <= innerWidth + 0.5, hijosFuera };
  }
  return out;
}

const pulsar = (page, sel) => page.evaluate((s) => { const b = document.querySelector(s); if (!b) return false; b.click(); return true; }, sel);
const pulsarTexto = (page, t) => page.evaluate((x) => {
  const b = [...document.querySelectorAll('button')].find((n) => (n.textContent || '').trim() === x && (n.offsetParent || n.getClientRects().length));
  if (!b) return false; b.click(); return true;
}, t);

const medida = { modo: ARBOL ? 'despues' : 'antes', job: JOB, arbol: ARBOL, cuando: new Date().toISOString(), pasadas: {} };
const browser = await chromium.launch();
let abortadas = 0;
let servidas = 0;
const simuladas = [];

try {
  for (const p of PASADAS) {
    const escenarios = ARBOL ? ['201', 'cruce', 'otro'] : ['antes'];
    const m = {};
    medida.pasadas[p.clave] = m;
    for (const esc of escenarios) {
      const ctx = await browser.newContext({
        viewport: { width: p.w, height: p.h }, deviceScaleFactor: p.movil ? 2 : 1, isMobile: p.movil, hasTouch: p.movil,
        serviceWorkers: 'block', locale: 'es-ES', timezoneId: 'Europe/Madrid',
      });
      await ctx.addCookies([{ name: 'pf_session', value: cookie, domain: 'yaqu.app', path: '/', secure: true, httpOnly: true }]);
      const page = await ctx.newPage();
      let facturaExistente = null;
      page.on('response', async (res) => {
        if (/\/admin\/jobs\/\d+\/facturable$/.test(new URL(res.url()).pathname)) {
          try {
            const d = await res.json();
            const doc = [...(d.gastos || []).map((g) => g.facturadoEn), ...(d.partes || []).map((x) => x.documento)]
              .find((x) => x && x.tipo === 'factura' && x.id);
            if (doc) facturaExistente = doc.id;
          } catch (_) { /* sin cuerpo */ }
        }
      });
      await page.route('**/*', (route) => {
        const req = route.request();
        const u = new URL(req.url());
        if (req.method() === 'POST' && u.hostname === 'yaqu.app' && /^\/admin\/jobs\/\d+\/facturar$/.test(u.pathname)) {
          simuladas.push({ pasada: p.clave, esc, ruta: u.pathname, cuerpo: JSON.parse(req.postData() || 'null') });
          if (esc === 'cruce') return route.fulfill({ status: 409, contentType: 'application/json', body: JSON.stringify({ error: 'trabajo_algo_ya_facturado' }) });
          if (esc === 'otro') return route.fulfill({ status: 409, contentType: 'application/json', body: JSON.stringify({ error: 'cliente_distinto_del_trabajo' }) });
          return route.fulfill({ status: 201, contentType: 'application/json',
            body: JSON.stringify({ ok: true, factura: { id: facturaExistente, number: 'SIMULADA', total: '0', currency: 'EUR' }, veriFactu: null }) });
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
      m[esc] = r;
      const pre = `${p.clave}-${esc}`;

      await page.goto(`https://yaqu.app/dashboard/#jobs-detail/${JOB}`, { waitUntil: 'networkidle' });
      await page.waitForSelector('.detail-head-acciones', { timeout: 20000 });
      await page.waitForTimeout(1000);
      r.rol = await page.evaluate(() => window.appUserRole || null);
      await pulsarTexto(page, 'Facturas');
      await page.waitForTimeout(400);
      r.boton = await pulsar(page, '[data-emision-de-todo-el-trabajo]');
      await page.waitForSelector('[data-factura-del-trabajo]', { timeout: 15000 });
      await page.waitForTimeout(1200);
      // Lo primero que se pueda elegir: un parte, y si no, un gasto con precio 10.
      r.eleccion = await page.evaluate(() => {
        const parte = document.querySelector('[data-parte-elegible] input[type=checkbox]');
        if (parte) { parte.click(); return 'parte ' + parte.closest('[data-parte-elegible]').dataset.parteElegible; }
        const precio = document.querySelector('[data-precio]');
        if (precio) { precio.value = '10'; precio.dispatchEvent(new Event('input', { bubbles: true })); return 'gasto ' + precio.dataset.precio; }
        return null;
      });
      r.primaria = await page.evaluate(() => [...document.querySelectorAll('.presupuesto-trabajo__pie button')].map((b) => {
        const q = b.getBoundingClientRect(); return { t: b.textContent.trim(), w: Math.round(q.width), h: Math.round(q.height), disabled: b.disabled };
      }));
      r.seleccionDesbordes = await page.evaluate(medirDesbordes, ['[data-factura-del-trabajo]']);
      await page.screenshot({ path: path.join(OUT, `${pre}-1-seleccion.png`) });
      if (!ARBOL) {
        // El «antes»: «Revisar y emitir» enseña la revisión de solo lectura. NO se pulsa «Emitir factura».
        r.pulsoRevisar = await pulsar(page, '[data-revisar-factura]');
        await page.waitForTimeout(500);
        r.revision = await page.evaluate(() => !!document.querySelector('[data-revision-factura]'));
        await page.screenshot({ path: path.join(OUT, `${pre}-2-revision.png`), fullPage: true });
        await ctx.close();
        continue;
      }

      // ── «Abrir factura» (T1) → el editor, en la ficha ──
      const hashAntes = await page.evaluate(() => location.hash);
      r.pulsoAbrir = await pulsar(page, '[data-abrir-factura]');
      // Las líneas viven en el paso 2 («Conceptos»): en el 1 están en el DOM pero no a la vista.
      await page.waitForSelector('[data-editor-factura-del-trabajo] .quote-line', { state: 'attached', timeout: 15000 });
      await page.waitForTimeout(1500);
      r.editor = await page.evaluate((h) => {
        const ed = document.querySelector('[data-editor-factura-del-trabajo]');
        const tira = ed.querySelector('[data-tira-del-trabajo]');
        const q = tira ? tira.getBoundingClientRect() : null;
        const t3 = tira ? tira.querySelector('[data-cambiar-lo-elegido]') : null;
        const qb = t3 ? t3.getBoundingClientRect() : null;
        return {
          mismoHash: location.hash === h,
          seleccionEscondida: !!document.querySelector('[data-factura-del-trabajo]')?.hidden,
          titulo: ed.querySelector('.quotes-title')?.textContent || null,
          tira: tira ? { texto: tira.querySelector('[data-tira-texto]')?.textContent, enCabecera: !!tira.closest('.quotes-header-block'),
            y: Math.round(q.top), alto: Math.round(q.height), t3: qb ? { w: Math.round(qb.width), h: Math.round(qb.height) } : null } : null,
          lineas: [...ed.querySelectorAll('.quote-line')].map((l) => l.querySelector('input')?.value || ''),
          cliente: ed.querySelector('select[name=customer_id]')?.value || null,
          panelGastos: !!ed.querySelector('.gastos-trabajo-editor, [data-gastos-del-trabajo]'),
        };
      }, hashAntes);
      r.editorDesbordes = await page.evaluate(medirDesbordes, ['[data-editor-factura-del-trabajo]', '[data-tira-del-trabajo]']);
      await page.screenshot({ path: path.join(OUT, `${pre}-2-editor.png`) });

      // Se EDITA un precio (el de la primera línea, +1) antes de emitir: lo que viaje tiene que ser esto.
      r.precioEditado = await page.evaluate(() => {
        const l = document.querySelector('[data-editor-factura-del-trabajo] .quote-line');
        const num = [...l.querySelectorAll('input[type=number]')];
        const precio = num[1];
        if (!precio) return null;
        precio.value = String((Number(precio.value) || 0) + 1);
        precio.dispatchEvent(new Event('input', { bubbles: true }));
        return Number(precio.value);
      });
      // «Emitir factura» del editor (último paso). Se pulsa por su texto, como el profesional.
      r.pulsoEmitir = await page.evaluate(() => {
        const b = [...document.querySelectorAll('[data-editor-factura-del-trabajo] button')].find((x) => /^Emitir/.test((x.textContent || '').trim()));
        if (!b) return false; b.scrollIntoView({ block: 'center' }); b.click(); return true;
      });
      await page.waitForTimeout(2000);
      r.simulada = simuladas.filter((s) => s.pasada === p.clave && s.esc === esc).at(-1) || null;
      if (esc === '201') {
        r.tras201 = await page.evaluate(() => ({ hash: location.hash, titulo: (document.getElementById('view-title')?.textContent || '').trim() }));
        await page.screenshot({ path: path.join(OUT, `${pre}-3-tras-emitir.png`) });
      } else {
        r.trasError = await page.evaluate(() => {
          const ed = document.querySelector('[data-editor-factura-del-trabajo]');
          const cruce = ed?.querySelector('[data-se-cruzo]');
          const emitir = ed ? [...ed.querySelectorAll('button')].find((x) => /^Emitir/.test((x.textContent || '').trim())) : null;
          const alertas = ed ? [...ed.querySelectorAll('.alert.error, .alert-error, [role=alert]')].filter((a) => a.offsetParent).map((a) => a.textContent.trim()).filter(Boolean) : [];
          return { cruceVisible: !!(cruce && !cruce.hidden), cruce: cruce?.textContent, emitirApagado: emitir ? emitir.disabled : null, alertas };
        });
        await page.evaluate(() => document.querySelector('[data-tira-del-trabajo]')?.scrollIntoView({ block: 'start' }));
        await page.screenshot({ path: path.join(OUT, `${pre}-3-error.png`) });
        r.pulsoT3 = await pulsar(page, '[data-cambiar-lo-elegido]');
        await page.waitForTimeout(1500);
        r.trasT3 = await page.evaluate(() => ({
          editor: !!document.querySelector('[data-editor-factura-del-trabajo]'),
          seleccionVisible: !!document.querySelector('[data-factura-del-trabajo]') && !document.querySelector('[data-factura-del-trabajo]').hidden,
          marcado: [...document.querySelectorAll('[data-factura-del-trabajo] input[type=checkbox]')].filter((c) => c.checked).length,
        }));
        await page.screenshot({ path: path.join(OUT, `${pre}-4-tras-cambiar.png`) });
      }
      await ctx.close();
    }
  }
} finally {
  await browser.close();
}
medida.abortadas = abortadas;
medida.servidas = servidas;
medida.simuladas = simuladas;
fs.writeFileSync(path.join(OUT, `medida-${medida.modo}.json`), JSON.stringify(medida, null, 2));
console.log(JSON.stringify({ modo: medida.modo, abortadas, servidas, simuladas: simuladas.length }));
