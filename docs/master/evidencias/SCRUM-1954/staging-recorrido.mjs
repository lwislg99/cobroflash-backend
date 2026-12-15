// SCRUM-1954b · recorrido en STAGING de la ficha del cliente con el silencio (cuenta QA, comercio 2).
// Solo staging. Patrón copiado de docs/master/evidencias/SCRUM-1833/staging-recorrido.mjs (jv-j2fi).
//
// Uso, desde la raíz del árbol (con el `.env` del árbol):
//   node docs/master/evidencias/SCRUM-1954/staging-recorrido.mjs > <fuera del árbol>/salida.txt
//
// · El secreto de `POST /auth/test-login` se LEE del `.env` por código; se imprime su LONGITUD, nunca
//   su valor. Ni él ni la cookie se escriben en la salida (que tampoco nombra la cookie).
// · Se niega a correr si la URL no es la de staging, y CORTA en el navegador cualquier petición a
//   `send-*`, `resend-*`, `confirm-bizum` o `/auth/logout` (las cuenta: tienen que salir 0).
// · Los clics van por `el.click()` en la página (`scroll-behavior: smooth` cuelga el de puppeteer).
// · Cada paso exige su elemento y su texto, o lanza con el nombre del paso (cicatriz J2 de SCRUM-1784).
// · Antes de cada captura espera a que no corra ninguna animación (la misma cicatriz: captura a mitad
//   de un fundido).
// · (d) «no comprobable» NO se provoca: exigiría romper la lista de silenciados del comercio.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import puppeteer from 'puppeteer-core';
import { lanzarNavegador } from '../../../../scripts/_navegador.mjs';

const BASE = 'https://yaqu-staging-production.up.railway.app';
if (!/^https:\/\/yaqu-staging-production\.up\.railway\.app$/.test(BASE)) throw new Error('solo staging');
const HOST = new URL(BASE).host;
const EMAIL = 'qa@staging.yaqu';
const DIR = path.dirname(fileURLToPath(import.meta.url));
const CLIENTE = '[QA-1954] Cliente de pruebas del silencio';
const PROHIBIDAS = /\/(send-[^/?]*|resend-[^/?]*|confirm-bizum)(\/|\?|$)|\/auth\/logout/;
const RUTA_SILENCIO = /^\/admin\/customers\/(\d+)\/silencio$/;
const COOKIE = 'pf_session';

// Los literales firmados, COPIADOS de la descripción de SCRUM-1954 en Jira (firma SCRUM-1656 c.23150,
// uso nº38) y cotejados con docs/microcopy/2026-12-03-SCRUM-1915-silenciar-cliente.md. No del código.
const FIRMADOS = {
  insignia: 'Silenciado: no se le envía nada',
  silenciar: 'Silenciar envíos',
  quitar: 'Quitar silencio',
};
// Lo que tiene que verse en cada estado (descripción de SCRUM-1954: UN botón según el estado).
const ESPERADO = {
  'sin-silencio': { insignia: null, boton: FIRMADOS.silenciar, get: false },
  silenciado: { insignia: FIRMADOS.insignia, boton: FIRMADOS.quitar, get: true },
  quitado: { insignia: null, boton: FIRMADOS.silenciar, get: false },
};

function secretoDelEnv() {
  const txt = fs.readFileSync('.env', 'utf8');
  const m = txt.match(/^E2E_TEST_LOGIN_SECRET=(.*)$/m); // nombre LITERAL (cicatriz J2 de 1732f)
  if (!m) throw new Error('sin E2E_TEST_LOGIN_SECRET en .env');
  return m[1].trim().replace(/^["']|["']$/g, '');
}

const out = [];
const log = (s) => { out.push(s); console.log(s); };
log('# SCRUM-1954b · salida de staging-recorrido.mjs (un login; sin cookie ni secreto)');

// ── 1 · login por fetch (UN intento) ───────────────────────────────────────────────────────────
const h = await fetch(BASE + '/version');
log(`staging /version = ${(await h.json()).version} · Date ${h.headers.get('date')}`);
const secreto = secretoDelEnv();
log(`secreto de test-login leído del .env: longitud ${secreto.length} (el valor no se imprime)`);
const l = await fetch(BASE + '/auth/test-login', {
  method: 'POST', headers: { 'content-type': 'application/json' },
  body: JSON.stringify({ email: EMAIL, secret: secreto }),
});
const sc = (l.headers.getSetCookie ? l.headers.getSetCookie() : []).map((c) => c.split(';')[0]);
const sesion = sc.find((c) => c.startsWith(COOKIE + '='));
log(`login ${l.status} · cookie de sesión ${sesion ? 'recibida' : 'NO recibida'} · Date ${l.headers.get('date')}`);
if (l.status !== 200 || !sesion) { log('CIEGO: sin sesión (un 404 no distingue flag, secreto o allowlist). PARO.'); process.exit(2); }

// GET por fetch con la cookie: la segunda sonda, independiente de lo que pinta la página.
async function leerPorFetch(ruta) {
  const r = await fetch(BASE + ruta, { headers: { cookie: sesion } });
  let cuerpo = null;
  try { cuerpo = await r.json(); } catch { cuerpo = null; }
  return { status: r.status, cuerpo, date: r.headers.get('date') };
}

// ── 2 · navegador ────────────────────────────────────────────────────────────────────────────
const nav = await lanzarNavegador(puppeteer, { headless: 'new' });
if (!nav) { log('CIEGO: el navegador no arrancó'); process.exit(3); }
const page = await nav.newPage();
await page.setCookie({ name: COOKIE, value: sesion.slice(COOKIE.length + 1), domain: HOST, path: '/', httpOnly: true, secure: true });
await page.setRequestInterception(true);
const cortadas = [];
const errores = [];
const hosts = {};
const silencio = []; // cada respuesta de /admin/customers/:id/silencio que vio el navegador
page.on('request', (r) => {
  const u = new URL(r.url());
  hosts[u.host] = (hosts[u.host] || 0) + 1;
  if (u.host === HOST && PROHIBIDAS.test(u.pathname)) { cortadas.push(`${r.method()} ${u.pathname}`); return r.abort(); }
  return r.continue();
});
page.on('response', (r) => {
  const u = new URL(r.url());
  if (u.host !== HOST) return;
  if (r.status() >= 400) errores.push(`${r.request().method()} ${u.pathname} → ${r.status()}`);
  const m = u.pathname.match(RUTA_SILENCIO);
  if (m) silencio.push({ metodo: r.request().method(), status: r.status(), id: Number(m[1]) });
});
const consola = [];
const avisos1954 = [];
page.on('console', (m) => {
  if (m.type() === 'error') consola.push(m.text().slice(0, 200));
  if (m.text().includes('[SCRUM-1954]')) avisos1954.push(m.text().slice(0, 200));
});
page.on('pageerror', (e) => consola.push('pageerror: ' + String(e.message).slice(0, 200)));
const dialogos = [];
page.on('dialog', async (d) => { dialogos.push({ tipo: d.type(), texto: d.message() }); await d.dismiss(); });

async function paso(nombre, fn) {
  try { return await fn(); } catch (e) {
    await page.screenshot({ path: path.join(DIR, `staging-fallo-${nombre}.png`), fullPage: true }).catch(() => {});
    throw new Error(`PASO «${nombre}»: ${e.message}`);
  }
}
const clicEn = (sel, texto) => page.evaluate((s, t) => {
  const n = [...document.querySelectorAll(s)].find((x) => !t || x.textContent.trim().startsWith(t));
  if (!n) return false; n.click(); return true;
}, sel, texto || null);
const esRespuestaDe = (metodo, re) => (r) => {
  const u = new URL(r.url());
  return u.host === HOST && r.request().method() === metodo && re.test(u.pathname);
};
// La cabecera pinta el estado que se espera: insignia (o su ausencia) y el texto EXACTO del botón.
const esperarEstado = (e, ms = 15000) => page.waitForFunction((ins, bot) => {
  const i = document.getElementById('c360-silencio');
  const b = document.getElementById('btn-silencio-360');
  if (!b || b.disabled || b.textContent !== bot) return false;
  return ins === null ? !i : !!i && i.textContent === ins;
}, { timeout: ms }, e.insignia, e.boton);
const sinAnimaciones = () => page.waitForFunction(
  () => document.getAnimations().every((a) => a.playState !== 'running'), { timeout: 3000 },
).then(() => true, () => false);

// Lo que se mide en cada captura: el bloque de SCRUM-1833/medir-390-1280.js, apuntado a la cabecera
// de la ficha (la zona del silencio), + contraste de la insignia y del botón + el texto de la zona.
async function medir(estado) {
  for (const ancho of [390, 1280]) {
    await page.setViewport({ width: ancho, height: 900 });
    await new Promise((r) => setTimeout(r, 400));
    const quieta = await sinAnimaciones();
    const m = await page.evaluate(() => {
      const rgb = (s) => (s.match(/[\d.]+/g) || []).map(Number);
      const lum = ([r, g, b]) => {
        const c = [r, g, b].map((v) => { v /= 255; return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; });
        return 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2];
      };
      const fondo = (n) => {
        for (let x = n; x; x = x.parentElement) {
          const c = rgb(getComputedStyle(x).backgroundColor);
          if (c.length === 3 || (c.length === 4 && c[3] > 0)) return { nodo: x === n ? 'propio' : (x.id || x.className || x.tagName).toString().slice(0, 30), c: c.slice(0, 3), css: getComputedStyle(x).backgroundColor };
        }
        return { nodo: 'ninguno', c: [255, 255, 255], css: '(sin fondo: blanco)' };
      };
      const contraste = (n) => {
        if (!n) return null;
        const cs = getComputedStyle(n);
        const f = fondo(n);
        const a = lum(rgb(cs.color)); const b = lum(f.c);
        const r = (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05);
        const box = n.getBoundingClientRect();
        return { tinta: cs.color, fondo: f.css, fondoDe: f.nodo, ratio: Math.round(r * 100) / 100, letra: `${cs.fontSize} ${cs.fontWeight}`, caja: `${Math.round(box.width)}x${Math.round(box.height)}` };
      };
      const de = document.documentElement;
      const nombre = document.querySelector('.c360-nombre');
      const zona = nombre ? nombre.closest('.customers-card') : null;
      const sel = 'button, input, select, textarea, a[href]';
      const visibles = zona ? [...zona.querySelectorAll(sel)].filter((n) => n.offsetParent !== null) : [];
      const pequenos = visibles.map((n) => {
        const r = n.getBoundingClientRect();
        return { q: (n.id || n.textContent || n.type || '').trim().slice(0, 30), w: Math.round(r.width), h: Math.round(r.height) };
      }).filter((x) => x.h < 44 || x.w < 44);
      const fuera = zona ? [...zona.querySelectorAll('*')].filter((n) => n.getBoundingClientRect().right > window.innerWidth + 0.5)
        .map((n) => (n.id || n.className || n.tagName).toString().slice(0, 30)) : [];
      const ins = document.getElementById('c360-silencio');
      const bot = document.getElementById('btn-silencio-360');
      const acciones = [...document.querySelectorAll('.c360-cabecera-acciones > button')].map((b) => b.textContent.trim().slice(0, 30));
      return {
        scroll: de.scrollWidth, vista: de.clientWidth, interactivos: visibles.length, pequenos, fuera,
        insignia: ins ? ins.textContent : null, insigniaClase: ins ? ins.className : null,
        boton: bot ? bot.textContent : null, botonClase: bot ? bot.className : null,
        cInsignia: contraste(ins), cBoton: contraste(bot), acciones,
        texto: zona ? zona.innerText : '(sin cabecera)',
        rol: window.appUserRole || null,
      };
    });
    await page.screenshot({ path: path.join(DIR, `staging-${estado}-${ancho}.png`), fullPage: true });
    log(`${estado}@${ancho} · animaciones quietas: ${quieta} · scroll ${m.scroll}/${m.vista} · interactivos en la cabecera ${m.interactivos} · <44: ${JSON.stringify(m.pequenos)} · se salen ${m.fuera.length} ${JSON.stringify(m.fuera)}`);
    log(`   insignia=${JSON.stringify(m.insignia)} (${m.insigniaClase}) · botón=${JSON.stringify(m.boton)} (${m.botonClase})`);
    log(`   contraste insignia: ${JSON.stringify(m.cInsignia)}`);
    log(`   contraste botón: ${JSON.stringify(m.cBoton)}`);
    if (ancho === 1280) {
      log(`   acciones de la cabecera, en orden: ${JSON.stringify(m.acciones)}`);
      log(`   texto[${estado}] = ${JSON.stringify(m.texto)}`);
    }
    m.estado = estado; m.ancho = ancho;
    medidas.push(m);
  }
}
const medidas = [];
const gets = {};
let fallo = null;
let idCliente = null;
let silenciadoAhora = null; // lo último que dijo el GET por fetch: para limpiar si algo se rompe a mitad

async function cruzarGet(estado) {
  const g = await leerPorFetch(`/admin/customers/${idCliente}/silencio`);
  gets[estado] = g;
  silenciadoAhora = g.cuerpo && typeof g.cuerpo.silenciado === 'boolean' ? g.cuerpo.silenciado : silenciadoAhora;
  log(`   GET /admin/customers/${idCliente}/silencio por fetch → ${g.status} ${JSON.stringify(g.cuerpo)} · Date ${g.date}`);
}

try {
  await page.setViewport({ width: 1280, height: 900 });
  await paso('entrar', async () => {
    const r = await page.goto(BASE + '/dashboard/', { waitUntil: 'networkidle2', timeout: 60000 });
    log(`GET /dashboard/ → ${r.status()} · url final ${new URL(page.url()).pathname}`);
    await page.waitForSelector('.nav-item[data-view="customers"]', { timeout: 30000 });
    log(`window.appUserRole = ${await page.evaluate(() => window.appUserRole || null)}`);
  });
  // (a) cliente NUEVO por la UI, y su ficha sin silencio
  await paso('crear-cliente', async () => {
    if (!(await clicEn('.nav-item[data-view="customers"]'))) throw new Error('sin «Clientes» en el menú');
    await page.waitForFunction(() => [...document.querySelectorAll('button.btn-primary')].some((x) => x.textContent.includes('Nuevo cliente')), { timeout: 15000 });
    if (!(await clicEn('button.btn-primary', 'Nuevo cliente'))) throw new Error('sin botón «Nuevo cliente»');
    await page.waitForSelector('input[name="name"]', { visible: true, timeout: 10000 });
    await page.evaluate((v) => { const i = [...document.querySelectorAll('input[name="name"]')].find((x) => x.offsetParent !== null); i.value = v; i.dispatchEvent(new Event('input', { bubbles: true })); }, CLIENTE);
    const ok = await page.evaluate(() => { const i = [...document.querySelectorAll('input[name="name"]')].find((x) => x.offsetParent !== null); const b = i.form?.querySelector('button[type="submit"]'); if (!b) return false; b.click(); return true; });
    if (!ok) throw new Error('sin «Guardar» en el alta de cliente');
    await page.waitForFunction((n) => document.querySelector('.c360-nombre') || [...document.querySelectorAll('tr')].some((t) => t.textContent.includes(n)), { timeout: 20000 }, CLIENTE);
    if (!(await page.$('.c360-nombre'))) {
      // Solo la fila que lleva el nombre: nunca «la primera» (sería el cliente de otro).
      const abierta = await page.evaluate((n) => { const t = [...document.querySelectorAll('tr')].find((x) => x.textContent.includes(n)); if (!t) return false; t.click(); return true; }, CLIENTE);
      if (!abierta) throw new Error('el cliente nuevo no aparece en la lista');
      await page.waitForSelector('.c360-nombre', { timeout: 20000 });
    }
    const nombre = await page.evaluate(() => document.querySelector('.c360-nombre').textContent);
    if (nombre !== CLIENTE) throw new Error(`la ficha abierta es de «${nombre}», no del cliente de pruebas`);
    await esperarEstado(ESPERADO['sin-silencio']);
    const ids = [...new Set(silencio.map((s) => s.id))];
    if (ids.length !== 1) throw new Error(`ids vistos en /silencio: ${JSON.stringify(ids)} (se esperaba uno)`);
    idCliente = ids[0];
    log(`(a) cliente creado por la UI y ficha abierta · nombre en la ficha = ${JSON.stringify(nombre)} · id ${idCliente}`);
    await medir('sin-silencio');
    await cruzarGet('sin-silencio');
  });
  // (b) «Silenciar envíos»
  await paso('silenciar', async () => {
    // 1.ª pasada: `page.waitForResponse` NO vio el POST (ni el `response` de la página) y la cabecera SÍ
    // repintó. Desde la 2.ª, la prueba del cambio es el DOM + el GET por fetch, no el evento de puppeteer.
    if (!(await clicEn('#btn-silencio-360', FIRMADOS.silenciar))) throw new Error('sin botón «Silenciar envíos»');
    await esperarEstado(ESPERADO.silenciado);
    log(`(b) clic en «${FIRMADOS.silenciar}» → la cabecera repinta con la insignia y «${FIRMADOS.quitar}»`);
    await medir('silenciado');
    await cruzarGet('silenciado');
  });
  // (c) «Quitar silencio»
  await paso('quitar', async () => {
    if (!(await clicEn('#btn-silencio-360', FIRMADOS.quitar))) throw new Error('sin botón «Quitar silencio»');
    await esperarEstado(ESPERADO.quitado);
    log(`(c) clic en «${FIRMADOS.quitar}» → la cabecera repinta sin insignia y con «${FIRMADOS.silenciar}»`);
    await medir('quitado');
    await cruzarGet('quitado');
  });
} catch (e) {
  fallo = e.message;
  log('🔴 ' + fallo);
}

// Si algo se rompió con el cliente silenciado, se le quita por la misma función que usa la ficha.
// Sin mirar `silenciadoAhora`: en la 1.ª pasada valía `false` (el último GET, de ANTES del clic) con el
// cliente ya silenciado. Quitar el silencio es idempotente.
if (fallo && idCliente) {
  const r = await page.evaluate((ruta) => window.apiRequest(ruta, { method: 'DELETE' }).then((x) => JSON.stringify(x), (e) => 'error ' + (e && e.status)), `/admin/customers/${idCliente}/silencio`).catch((e) => 'no se pudo: ' + e.message);
  log(`limpieza tras el fallo: DELETE silencio por apiRequest → ${r}`);
}

// (e) borrar el cliente de pruebas por la UI («Eliminar cliente» de la ficha, SCRUM-1868b)
let borrado = 'no intentado';
if (idCliente) {
  try {
    await paso('borrar-cliente', async () => {
      await page.setViewport({ width: 1280, height: 900 });
      if (!(await clicEn('[data-accion="abrir-borrado"]'))) throw new Error('sin «Eliminar cliente» en la ficha');
      await page.waitForSelector('[data-accion="confirmar-borrado"]:not([disabled])', { timeout: 20000 });
      // Silenciado en este punto, el borrado dejaría su id en la lista del comercio sin ruta que lo quite
      // (1.ª pasada): solo se borra si el GET por fetch acaba de decir `silenciado: false`.
      const antes = await leerPorFetch(`/admin/customers/${idCliente}/silencio`);
      if (!(antes.status === 200 && antes.cuerpo && antes.cuerpo.silenciado === false)) throw new Error(`no se borra: silencio = ${antes.status} ${JSON.stringify(antes.cuerpo)}`);
      if (!(await clicEn('[data-accion="confirmar-borrado"]'))) throw new Error('sin «Eliminar» en el modal');
      await page.waitForFunction(() => !document.querySelector('[data-rol="modal-borrar-cliente"]'), { timeout: 20000 });
      const g = await leerPorFetch(`/admin/customers/${idCliente}`);
      const s = await leerPorFetch(`/admin/customers/${idCliente}/silencio`);
      borrado = `«Eliminar cliente» → modal → «Eliminar» → el modal se cierra · después, GET /admin/customers/${idCliente} por fetch → ${g.status} · GET …/silencio → ${s.status} ${JSON.stringify(s.cuerpo)}`;
    });
  } catch (e) { borrado = 'FALLÓ: ' + e.message; }
}
log(`(e) borrar el cliente de pruebas por la UI: ${borrado}`);

// ── cotejo: lo VISTO contra lo esperado, en los dos anchos, y contra el GET por fetch ─────────────
const filas = [];
for (const m of medidas) {
  const e = ESPERADO[m.estado];
  filas.push([`${m.estado}@${m.ancho} insignia`, m.insignia === e.insignia]);
  filas.push([`${m.estado}@${m.ancho} botón`, m.boton === e.boton]);
  filas.push([`${m.estado}@${m.ancho} insignia ausente del texto`, e.insignia === null ? !m.texto.includes(FIRMADOS.insignia) : m.texto.includes(FIRMADOS.insignia)]);
  filas.push([`${m.estado}@${m.ancho} un solo botón de silencio`, (m.texto.includes(FIRMADOS.silenciar) ? 1 : 0) + (m.texto.includes(FIRMADOS.quitar) ? 1 : 0) === 1]);
}
for (const [estado, e] of Object.entries(ESPERADO)) {
  const g = gets[estado];
  filas.push([`${estado} GET silenciado=${e.get}`, !!g && g.status === 200 && g.cuerpo && g.cuerpo.silenciado === e.get]);
  filas.push([`${estado} GET desde ${e.get ? 'con fecha' : 'null'}`, !!g && g.cuerpo && (e.get ? !Number.isNaN(Date.parse(g.cuerpo.desde)) : g.cuerpo.desde === null)]);
}
log(`cotejo: ${filas.filter((f) => f[1]).length} de ${filas.length} filas como se esperaba (${medidas.length} capturas medidas de 6)`);
for (const [k, v] of filas) if (!v) log(`   NO: ${k}`);
const vistos = Object.entries(FIRMADOS).map(([k, s]) => [k, medidas.some((m) => m.insignia === s || m.boton === s)]);
log(`literales firmados vistos EXACTOS en staging: ${vistos.filter((v) => v[1]).length} de ${vistos.length} · ${JSON.stringify(Object.fromEntries(vistos))}`);
log(`respuestas de /silencio vistas por el navegador: ${JSON.stringify(silencio)}`);
log(`avisos [SCRUM-1954] en consola (no comprobable): ${avisos1954.length} ${JSON.stringify(avisos1954)}`);
log(`diálogos: ${JSON.stringify(dialogos)}`);
log(`peticiones cortadas por la cerradura (send-*/resend-*/confirm-bizum/logout): ${cortadas.length} ${JSON.stringify(cortadas)}`);
log(`respuestas >= 400 de staging: ${errores.length} ${JSON.stringify(errores)}`);
log(`errores de consola: ${consola.length} ${JSON.stringify(consola)}`);
log(`hosts pedidos: ${JSON.stringify(hosts)}`);
log('(d) «no comprobable» (503 silencio_no_comprobable): NO provocado; exige romper la lista de silenciados del comercio en staging. Lo cubre el banco de vistas de tests/scrum1954-la-ficha-pinta-el-silencio.test.mjs, no esta pasada.');
await nav.close();
const d = await fetch(BASE + '/version');
log(`fin · staging /version = ${(await d.json()).version} · Date ${d.headers.get('date')} · ${fallo ? 'CON FALLO' : 'completo'}`);
process.exit(fallo ? 1 : 0);
