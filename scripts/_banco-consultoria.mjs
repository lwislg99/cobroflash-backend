// scripts/_banco-consultoria.mjs — SCRUM-2004 · el banco común de los vigilantes de /consultoria
//
// Los cuatro guards de la página de consultoría (`guard-consultoria-*.mjs`) miden la MISMA página
// en el MISMO navegador. Lo que comparten vive aquí, para que no haya cuatro servidores, cuatro
// políticas de red y cuatro extractores que diverjan en silencio:
//
//   · el SERVIDOR de `public/` (o de otro árbol con `CONSULTORIA_PUBLIC`, que es como se mide la
//     rama de otra sesión o una copia mutada SIN tocar este árbol), con la cuenta de bytes servidos;
//   · la POLÍTICA DE RED: lo del propio origen pasa; de terceros, sólo lo DECLARADO en
//     `TERCEROS_DECLARADOS` con su motivo; lo demás se corta y se apunta (nada sale sin nombre);
//   · el EXTRACTOR DE TEXTO, que corre en el navegador: el parser de verdad es el del navegador,
//     no una expresión regular sobre el fichero (SCRUM-2004 ①);
//   · el JUEZ del texto, PURO, para poder probarlo en la tanda sin navegador
//     (`tests/scrum2004-vigilantes-de-consultoria.test.mjs`).
//
// Salidas de los guards (vocabulario de la puerta, `_hallazgos-y-ciegos.mjs`): 0 verde ·
// 1 hallazgo · 2 no supe medir · 3 el navegador no arranca · 4 sin servidor.
import fs from 'node:fs';
import path from 'node:path';
import http from 'node:http';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { levantarServidor } from './_servidor.mjs';

export const RAIZ = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
export const RUTA_PAGINA = '/consultoria/';
export const ANCHOS = Object.freeze([390, 1440]);
export const ALTO = 844;

/**
 * LA COPIA FIRMADA: la página ENTERA (HTML, JS y CSS) del commit que publicó el fundador con su GO
 * (`docs/master/SCRUM-2149.md`, «GO del fundador», 23-dic-2026). Son varios ficheros porque parte del
 * texto lo pintan `casos.js` y `consultoria.js`: firmar sólo `index.html` dejaría fuera esa parte.
 * Se lee DEL OBJETO DE GIT, no de una copia en el árbol: una copia se puede editar en el mismo PR que
 * cambia la página, y el guard compararía la página consigo misma. Si el objeto no está (clon
 * superficial), el guard dice NO SUPE MEDIR; nunca compara contra nada.
 */
export const FIRMADA = Object.freeze({
  commit: '870a435d03b1904e0bd7253da37d66d619bd4527',
  rutas: Object.freeze(['public/consultoria', 'public/webs-publicas.css']),
  registro: 'docs/master/SCRUM-2149.md',
  firma: 'docs/master/SCRUM-2149.md · «publica las webs», GO del fundador, 23-dic-2026',
});

/**
 * CÓMO SE FIRMA UN TEXTO NUEVO de esta página (después del GO de `FIRMADA`):
 * con una ficha de `docs/microcopy/` de las de siempre (su README), cuya RANURA empiece por
 * `consultoria` —p. ej. `2026-12-11-SCRUM-2003-consultoria-formulario.md`— y con la firma que el
 * oráculo `tests/_microcopy-aprobada.mjs` cuenta como aprobada (la del fundador, o la delegada
 * completa con la delegación vigente).
 *
 * 🔒 POR QUÉ LA RANURA Y NO «CONSTA EN ALGUNA FICHA»: «Que un texto exista en otra pantalla NO
 * acredita que nadie lo firmara» (A7), y SCRUM-1306 ya midió que «¿consta en alguna?» no vale para
 * un texto que se vuelve a firmar. Un «Enviar» firmado para el panel no firma el «Enviar» de aquí.
 */
export const RANURA_DE_CONSULTORIA = /^consultoria(-[a-z0-9-]+)?$/;

/**
 * Lo único de TERCEROS que la página puede pedir. Todo lo demás se corta y se apunta.
 * Hoy NINGUNO: la v3 dejó three.js y no pide nada fuera. Declarar uno es decisión con firma (regla 36
 * y SCRUM-1234: saca la IP del visitante). Forma: `{ url, motivo }`.
 */
export const TERCEROS_DECLARADOS = Object.freeze([]);

/**
 * WebGL en el runner. Chrome dejó de caer solo a SwiftShader para WebGL; sin estos dos argumentos
 * la escena 3D no arranca en CI, la página la quita (su `try/catch`) y los guards medirían una
 * página SIN escena creyendo que la han medido CON ella. Por eso además cada guard comprueba que
 * hay WebGL y, si no, lo DICE.
 */
export const ARGS_WEBGL = Object.freeze(['--use-angle=swiftshader', '--enable-unsafe-swiftshader']);

/**
 * ④ Los techos de peso: bytes que VIAJAN (gzip -9 estimado) en `guard-consultoria-peso.mjs`.
 * FIRMADOS por el orquestador en SCRUM-2004 c.23341. Medido el 24-dic-2026: 223,5 KB a 390 px y
 * 328,1 KB a 1440 px. Moverlos es una decisión con firma, escrita aquí con su ticket.
 */
export const TECHOS = Object.freeze({
  total: 400 * 1024,
  escena3d: 250 * 1024,
});

/**
 * Qué es «escena 3D». Hoy, el motor de puntos (`particulas.js`) y la imagen del cerebro de la que los saca
 * (`cerebro-640/1120.webp`); y, por si vuelven, three.js, modelos, texturas y descompresores.
 */
export const PATRON_3D = /\/particulas\.js|\/cerebro-\d+\.webp|three|\.(glb|gltf|bin|hdr|exr|ktx2|basis|drc|fbx|obj|usdz)(\?|$)|draco|basis_transcoder/i;

export function publicoDe(env = process.env) {
  const d = env.CONSULTORIA_PUBLIC;
  return d ? path.resolve(d) : path.join(RAIZ, 'public');
}

/** La página firmada, de los objetos de git: `{ ok, arbol: { ruta: Buffer } }` o `{ ok:false, motivo }`. */
export function leerFirmada(raiz = RAIZ) {
  const git = (...a) => spawnSync('git', a, { cwd: raiz, maxBuffer: 16 * 1024 * 1024 });
  const l = git('ls-tree', '-r', '--name-only', FIRMADA.commit, '--', ...FIRMADA.rutas);
  if (l.error) return { ok: false, motivo: 'git no se pudo lanzar: ' + l.error.message };
  const ficheros = String(l.stdout).split('\n').filter(Boolean);
  if (l.status !== 0 || !ficheros.includes('public/consultoria/index.html')) {
    return { ok: false, motivo: `git ls-tree ${FIRMADA.commit.slice(0, 9)} salió ${l.status} con ${ficheros.length} ficheros: ${String(l.stderr).trim().slice(0, 200)}` };
  }
  const arbol = {};
  for (const f of ficheros) {
    const r = git('show', `${FIRMADA.commit}:${f}`);
    if (r.status !== 0) return { ok: false, motivo: `git show ${f} salió ${r.status}` };
    arbol[f.slice('public'.length)] = r.stdout;
  }
  return { ok: true, arbol };
}

const TIPOS = {
  '.html': 'text/html; charset=utf-8', '.css': 'text/css; charset=utf-8', '.js': 'text/javascript; charset=utf-8',
  '.mjs': 'text/javascript; charset=utf-8', '.json': 'application/json', '.svg': 'image/svg+xml', '.png': 'image/png',
  '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.webp': 'image/webp', '.avif': 'image/avif', '.gif': 'image/gif',
  '.ico': 'image/x-icon', '.woff2': 'font/woff2', '.woff': 'font/woff', '.glb': 'model/gltf-binary',
  '.gltf': 'model/gltf+json', '.bin': 'application/octet-stream', '.hdr': 'application/octet-stream',
  '.ktx2': 'image/ktx2', '.wasm': 'application/wasm', '.txt': 'text/plain; charset=utf-8', '.webmanifest': 'application/manifest+json',
};

/**
 * Servidor estático de `publico`. `arbol` sirve la página FIRMADA sin escribirla en ningún sitio: sus rutas
 * salen de ahí, y lo de `/consultoria/` que no esté en él da 404 (nunca se cuela un fichero de hoy). Lo que no es GET se apunta en
 * `envios` y se contesta con `noGet` (el formulario: SCRUM-2003 le pondrá servidor; aquí se le
 * contesta para poder leer lo que la página PINTA con cada respuesta).
 */
export async function servir({ publico = publicoDe(), arbol = null, noGet = { status: 200, cuerpo: '{"ok":true}' } } = {}) {
  const servidos = [];
  const envios = [];
  const srv = http.createServer((req, res) => {
    let ruta;
    try { ruta = decodeURIComponent(new URL(req.url, 'http://x').pathname); } catch { res.writeHead(400); res.end(); return; }
    if (req.method !== 'GET' && req.method !== 'HEAD') {
      let cuerpo = '';
      req.on('data', (c) => { cuerpo += c; });
      req.on('end', () => {
        envios.push({ metodo: req.method, ruta, bytes: cuerpo.length });
        res.writeHead(noGet.status, { 'content-type': 'application/json' });
        res.end(noGet.cuerpo);
      });
      return;
    }
    if (ruta.endsWith('/')) ruta += 'index.html';
    if (arbol && !Object.hasOwn(arbol, ruta) && ruta.startsWith(RUTA_PAGINA)) { res.writeHead(404); res.end(); return; }
    if (arbol && Object.hasOwn(arbol, ruta)) {
      const b = arbol[ruta];
      servidos.push({ ruta, bytes: b.length });
      res.writeHead(200, { 'content-type': TIPOS[path.extname(ruta)] || 'text/html; charset=utf-8', 'cache-control': 'no-store' });
      res.end(b);
      return;
    }
    const f = path.join(publico, ruta);
    if (!f.startsWith(publico)) { res.writeHead(403); res.end(); return; }
    fs.readFile(f, (e, b) => {
      if (e) { res.writeHead(404, { 'content-type': 'text/plain' }); res.end(); return; }
      servidos.push({ ruta, bytes: b.length });
      res.writeHead(200, { 'content-type': TIPOS[path.extname(f)] || 'application/octet-stream', 'cache-control': 'no-store' });
      res.end(b);
    });
  });
  const puerto = await levantarServidor(srv, 0, '127.0.0.1');
  return { srv, puerto, base: `http://127.0.0.1:${puerto}`, servidos, envios, cerrar: () => new Promise((r) => srv.close(() => r())) };
}

/** Instrumento que se instala ANTES de que corra la página: cuenta rAF y mutaciones del DOM. */
const INSTRUMENTO = () => {
  const { window, document, MutationObserver } = globalThis; // los del navegador: esto corre en la página
  window.__banco = { raf: 0, mutaciones: 0 };
  const orig = window.requestAnimationFrame.bind(window);
  window.requestAnimationFrame = (cb) => { window.__banco.raf += 1; return orig(cb); };
  const vigilar = () => {
    new MutationObserver((l) => { window.__banco.mutaciones += l.length; })
      .observe(document.documentElement, { subtree: true, childList: true, characterData: true, attributes: true });
  };
  if (document.documentElement) vigilar(); else document.addEventListener('DOMContentLoaded', vigilar);
};

/**
 * Abre la página con la política de red del banco. Devuelve `{ page, red }`:
 *   red.respuestas  [{ url, cuerpo, bytes, tipo, status }]  lo recibido de verdad
 *   red.cortados    [url]                           terceros NO declarados (cortados aquí)
 *   red.fallidos    [{ url, error }]                 lo que se pidió y no llegó (p. ej. el CDN caído)
 *   red.errores     [mensaje]                        errores de la página
 */
export async function abrir(nav, base, { ancho, alto = ALTO, reduce = false, ruta = RUTA_PAGINA, esperarRed = true } = {}) {
  const page = await nav.newPage();
  await page.setViewport({ width: ancho, height: alto });
  await page.emulateMediaFeatures([{ name: 'prefers-reduced-motion', value: reduce ? 'reduce' : 'no-preference' }]);
  await page.evaluateOnNewDocument(INSTRUMENTO);
  const red = { respuestas: [], cortados: [], fallidos: [], errores: [] };
  const origen = base; // `servir` la da ya como origen (http://127.0.0.1:puerto)
  const declarados = new Set(TERCEROS_DECLARADOS.map((t) => t.url));
  await page.setRequestInterception(true);
  page.on('request', (req) => {
    const u = req.url();
    if (u.startsWith('data:') || u.startsWith('blob:')) { req.continue(); return; }
    let o = null;
    try { o = new URL(u).origin; } catch { /* url rara: se corta */ }
    if (o === origen || declarados.has(u)) { req.continue(); return; }
    red.cortados.push(u);
    req.abort('blockedbyclient');
  });
  page.on('requestfinished', async (req) => {
    const r = req.response();
    if (!r) return;
    let cuerpo = null;
    try { cuerpo = Buffer.from(await r.buffer()); } catch { cuerpo = null; }
    red.respuestas.push({ url: req.url(), cuerpo, bytes: cuerpo ? cuerpo.length : null, tipo: req.resourceType(), status: r.status() });
  });
  page.on('requestfailed', (req) => {
    const u = req.url();
    if (red.cortados.includes(u)) return;
    red.fallidos.push({ url: u, error: (req.failure() || {}).errorText || '?' });
  });
  page.on('pageerror', (e) => red.errores.push(String(e && e.message || e).slice(0, 200)));
  await page.goto(base + ruta, { waitUntil: esperarRed ? 'networkidle0' : 'load', timeout: 60000 });
  return { page, red };
}

export const pausa = (ms) => new Promise((r) => setTimeout(r, ms));

/**
 * Baja la página entera a saltos de 0,8 ventanas (los de `_medir-en-reposo.mjs`) y vuelve arriba. Hace falta para que los
 * `IntersectionObserver` (revelados, contadores, la maqueta que arranca al verse) disparen: un
 * guard que mide sin bajar mide la página de ANTES de que el visitante la recorra.
 */
export async function recorrer(page, { espera = 120 } = {}) {
  const alto = await page.evaluate(() => document.documentElement.scrollHeight);
  const vent = await page.evaluate(() => window.innerHeight);
  for (let y = 0; y <= alto; y += Math.max(200, Math.floor(vent * 0.8))) {
    await page.evaluate((yy) => window.scrollTo(0, yy), y);
    await pausa(espera);
  }
  await page.evaluate(() => window.scrollTo(0, document.documentElement.scrollHeight));
  await pausa(espera * 3);
  await page.evaluate(() => window.scrollTo(0, 0));
  await pausa(espera * 3);
}

/** ¿Hay WebGL en ESTE navegador? Sin él, la escena 3D no se mide: se dice. */
export async function hayWebGL(page) {
  return page.evaluate(() => {
    const c = document.createElement('canvas');
    return !!(c.getContext('webgl2') || c.getContext('webgl'));
  });
}

// ═════════════════════════════════════════════════════════════════════════════════════════════
// ① EL TEXTO
// ═════════════════════════════════════════════════════════════════════════════════════════════

/**
 * La CLAVE con la que se compara un texto: el mismo texto SIN NINGÚN espacio.
 *
 * Por qué sin espacios y no normalizándolos: la v1 escribe `Ya<i>Qu</i> Consultoría` y
 * `completa<span>clientes…</span>`. Que la v2 cambie el marcado —un salto de línea, un `<span>`
 * más, un bloque partido en dos— cambia los espacios entre nodos y no cambia ni una palabra. Lo
 * que el ticket vigila son las palabras; el espaciado lo mide el guard de pantalla.
 */
export function claveDe(texto) {
  return String(texto).normalize('NFC').replace(/\s+/gu, '');
}

/** Las palabras de un texto (letras o cifras), para decir en el informe QUÉ es nuevo. */
export function palabrasDe(texto) {
  return String(texto).normalize('NFC').match(/[\p{L}\p{N}]+/gu) || [];
}

/**
 * El extractor, como función que se ejecuta EN la página (`page.evaluate`). El parser es el del
 * navegador: lo que se lee es el DOM ya construido y ya pintado por el JS de la página.
 *
 * Devuelve `{ unidades: [{ texto, nodos: [texto…] }], atributos: [{ donde, texto }] }`.
 *   · una UNIDAD es el texto de un bloque: los nodos de texto agrupados por su antepasado más
 *     cercano que NO sea de línea (`INLINE`). Así «Un día con cada equipo, <b>Te llevas:</b> el
 *     mapa…» es UNA unidad, como se lee.
 *   · se leen también los nodos OCULTOS (`hidden`, `display:none`): un aviso que sale al enviar
 *     está en el DOM antes de verse, y es texto que el visitante va a leer.
 *   · los ATRIBUTOS que se leen o se oyen: aria-label, aria-description, title, alt, placeholder,
 *     el value de los botones-input y los meta que enseña un buscador o una red social.
 */
export function extraerEnPagina() {
  const { document, NodeFilter } = globalThis; // los del navegador: esto corre en la página
  const INLINE = new Set(['A', 'ABBR', 'B', 'BDI', 'BDO', 'CITE', 'CODE', 'DATA', 'DFN', 'EM', 'I', 'KBD',
    'MARK', 'Q', 'S', 'SAMP', 'SMALL', 'SPAN', 'STRONG', 'SUB', 'SUP', 'TIME', 'U', 'VAR', 'WBR', 'BR', 'LABEL']);
  const FUERA = new Set(['SCRIPT', 'STYLE', 'TEMPLATE', 'NOSCRIPT']);
  const bloques = new Map();
  const w = document.createTreeWalker(document.documentElement, NodeFilter.SHOW_TEXT);
  for (let n = w.nextNode(); n; n = w.nextNode()) {
    if (!n.nodeValue || !n.nodeValue.trim()) continue;
    let p = n.parentElement;
    if (!p || FUERA.has(p.tagName) || p.closest('script,style,template,noscript')) continue;
    let b = p;
    while (b && INLINE.has(b.tagName) && b.parentElement) b = b.parentElement;
    if (!bloques.has(b)) bloques.set(b, []);
    bloques.get(b).push(n.nodeValue);
  }
  const unidades = [...bloques.values()].map((nodos) => ({ texto: nodos.join('').replace(/\s+/g, ' ').trim(), nodos: nodos.map((x) => x.replace(/\s+/g, ' ').trim()).filter(Boolean) }));
  const atributos = [];
  for (const a of ['aria-label', 'aria-description', 'title', 'alt', 'placeholder']) {
    for (const el of document.querySelectorAll('[' + a + ']')) {
      const v = (el.getAttribute(a) || '').trim();
      if (v) atributos.push({ donde: el.tagName.toLowerCase() + '[' + a + ']', texto: v });
    }
  }
  for (const el of document.querySelectorAll('input[type=submit][value],input[type=button][value],input[type=reset][value]')) {
    atributos.push({ donde: 'input[value]', texto: el.value });
  }
  const METAS = 'meta[name="description"],meta[property="og:title"],meta[property="og:description"],meta[property="og:site_name"],meta[name="twitter:title"],meta[name="twitter:description"],meta[name="application-name"],meta[name="apple-mobile-web-app-title"]';
  for (const el of document.querySelectorAll(METAS)) {
    const v = (el.getAttribute('content') || '').trim();
    if (v) atributos.push({ donde: 'meta ' + (el.getAttribute('name') || el.getAttribute('property')), texto: v });
  }
  return { unidades, atributos };
}

const VALORES_DE_PRUEBA = { email: 'prueba@ejemplo.es', tel: '600000000', number: '1', url: 'https://ejemplo.es' };
/** Un campo de texto que pide un correo o un teléfono: «Prueba» no le vale a la página y el envío no saldría. */
const PIDE_CONTACTO = 'contacto|correo|e-?mail';

/** Más pulsaciones que esto es que la página no deja de crear botones nuevos. */
const TOPE_DE_PULSACIONES = 400;

/**
 * Corre EN LA PÁGINA: pulsa un botón que aún no se haya pulsado, y dice si lo había. La identidad es
 * la pestaña, el texto (sin el número del globo, que cambia solo) y el orden entre los iguales, no el elemento: una vista repintada trae botones nuevos que son
 * los mismos, y uno que cambia de texto al acabar su demo cuenta como otro.
 */
function pulsarElSiguiente() {
  const { document } = globalThis;
  const m = (globalThis.__pulsados2004 ??= { hechos: new Set(), vistos: new Set() });
  const iguales = new Map();
  const libres = [];
  for (const b of document.querySelectorAll('button:not([type=submit]), [role=tab]')) {
    if (b.closest('form')) continue;
    const base = [b.closest('[role=tabpanel]')?.id, b.getAttribute('aria-label'), b.textContent.replace(/\d+/g, '').trim()].join('|');
    const n = iguales.get(base) || 0;
    iguales.set(base, n + 1);
    const clave = base + '|' + n;
    if (!b.disabled && !m.hechos.has(clave)) libres.push({ b, clave, navega: b.matches('nav button, [role=tab], .cs-a-ir') });
  }
  for (const x of libres) m.vistos.add(x.clave);
  // El menú y las pestañas, lo último: pulsarlos antes se llevaba la vista con sus botones sin tocar.
  const x = libres.find((y) => !y.navega) || libres[0];
  if (!x) return { ok: false, perdidos: [...m.vistos].filter((c) => !m.hechos.has(c)) };
  m.hechos.add(x.clave);
  x.b.click();
  return { ok: true };
}

/**
 * TODO el texto que la página puede enseñar, no sólo el de la primera pintura:
 *   ① al cargar (y tras recorrerla: lo que pintan los observadores);
 *   ② tras pulsar CADA botón que no envía (las zonas de la maqueta pintan su lectura);
 *   ③ tras ENVIAR cada formulario DOS veces: con un contacto que no vale (el aviso de datos) y con uno
 *      que sí, que es el que llega al servidor y pinta lo que diga `noGet`. Con solo la primera, los avisos
 *      de «recibido» y de «no entregado» no se leían nunca (24-dic-2026, visto por mutación).
 * `soloFormularios` se salta ②: para la segunda pasada, la del servidor que falla.
 * Devuelve `{ unidades: Map(clave → {texto,nodos,cuando}), atributos: Map(clave → {donde,texto}), pulsados, sinAcabar, perdidos, enviados, navego }`;
 * `sinAcabar` es que se llegó al tope con botones por pulsar, y `perdidos`, los que se vieron y desaparecieron
 * antes de pulsarlos: quien llama los da por no medidos.
 */
export async function extraerTodo(page, { soloFormularios = false } = {}) {
  const unidades = new Map();
  const atributos = new Map();
  const juntar = (r, cuando) => {
    for (const u of r.unidades) { const k = claveDe(u.texto); if (k && !unidades.has(k)) unidades.set(k, { ...u, cuando }); }
    for (const a of r.atributos) { const k = claveDe(a.texto); if (k && !atributos.has(k)) atributos.set(k, a); }
  };
  await recorrer(page);
  juntar(await page.evaluate(extraerEnPagina), 'al cargar');
  const urlInicial = page.url().split('#')[0];

  // Los botones se BUSCAN después de cada clic, no se cuentan al empezar: los de cada demo nacen al abrir
  // su pestaña, y contados una vez se quedaban casi todos sin pulsar (24-dic-2026, visto por mutación).
  let pulsados = 0;
  let sinAcabar = false;
  let perdidos = [];
  while (!soloFormularios) {
    const r = await page.evaluate(pulsarElSiguiente);
    if (!r.ok) { perdidos = r.perdidos; break; }
    if (pulsados >= TOPE_DE_PULSACIONES) { sinAcabar = true; break; }
    pulsados += 1;
    await pausa(120);
    juntar(await page.evaluate(extraerEnPagina), 'tras pulsar un botón');
  }

  const nForms = await page.evaluate(() => document.forms.length);
  let enviados = 0;
  let navego = null;
  for (let n = 0; n < nForms * 2; n++) {
    const i = Math.floor(n / 2);
    await page.evaluate((idx, V, valido, CONTACTO) => {
      const f = document.forms[idx];
      for (const el of f.querySelectorAll('input, textarea, select')) {
        const t = (el.getAttribute('type') || el.tagName).toLowerCase();
        if (['hidden', 'submit', 'button', 'reset', 'file', 'image'].includes(t)) continue;
        if (t === 'checkbox' || t === 'radio') { if (el.required) el.checked = true; continue; }
        if (t === 'select') continue;
        const pide = new RegExp(CONTACTO, 'i').test([el.name, el.id, el.closest('label')?.textContent].join(' '));
        el.value = pide ? (valido ? V.email : 'Prueba') : (V[t] || 'Prueba');
        el.dispatchEvent(new Event('input', { bubbles: true }));
      }
      if (f.requestSubmit) f.requestSubmit(); else f.submit();
    }, i, VALORES_DE_PRUEBA, n % 2 === 1, PIDE_CONTACTO);
    enviados += 1;
    await pausa(1200);
    if (page.url().split('#')[0] !== urlInicial) { navego = page.url(); break; }
    juntar(await page.evaluate(extraerEnPagina), 'tras enviar el formulario');
  }
  return { unidades, atributos, pulsados, sinAcabar, perdidos, enviados, formularios: nForms, navego };
}

/**
 * El conjunto FIRMADO: la clave de cada unidad, la de cada nodo de texto suelto y la de
 * cada atributo. Los nodos entran para que partir un bloque en dos (un `<span>` que pasa a `<div>`)
 * no se lea como texto nuevo: cada mitad ya estaba firmada tal cual.
 */
export function firmadasDe(extraccion) {
  const s = new Set();
  for (const u of extraccion.unidades.values()) { s.add(claveDe(u.texto)); for (const n of u.nodos) s.add(claveDe(n)); }
  for (const a of extraccion.atributos.values()) s.add(claveDe(a.texto));
  s.delete('');
  return s;
}

/** Las fichas de `docs/microcopy/` que firman texto de ESTA página. Recibe `aprobacionesDeMicrocopy()`. */
export function fichasDeConsultoria(aprobaciones) {
  const porClave = new Map();
  const fichas = [];
  for (const a of aprobaciones) {
    if (!a.ranura || !RANURA_DE_CONSULTORIA.test(a.ranura)) continue;
    fichas.push({ ruta: a.ruta, aprobada: a.aprobada, firmante: a.firmante, literales: a.literales.length });
    if (!a.aprobada) continue;
    for (const l of a.literales) { const k = claveDe(l); if (k && !porClave.has(k)) porClave.set(k, a.ruta); }
  }
  return { fichas, porClave };
}

/**
 * EL JUEZ. PURO. Una unidad vale si su clave está firmada, o si TODOS sus nodos lo están (el bloque
 * se re-maquetó sin cambiar el texto de ningún nodo). Un atributo vale si su clave está firmada.
 * `firmadas` es un Set de claves (la página firmada + las fichas de consultoría).
 * Devuelve la lista de hallazgos: `{ tipo, texto, sinFirma: [nodos], palabrasNuevas: [...] }`.
 */
export function juzgarTexto({ firmadas, vocabulario = new Set(), unidades, atributos }) {
  const hallazgos = [];
  const nuevas = (t) => [...new Set(palabrasDe(t).filter((p) => !vocabulario.has(p.toLowerCase())))];
  for (const u of unidades) {
    if (firmadas.has(claveDe(u.texto))) continue;
    const sinFirma = (u.nodos || []).filter((n) => !firmadas.has(claveDe(n)));
    if ((u.nodos || []).length > 0 && sinFirma.length === 0) continue;
    hallazgos.push({ tipo: 'texto', texto: u.texto, sinFirma: sinFirma.length ? sinFirma : [u.texto], palabrasNuevas: nuevas(u.texto), cuando: u.cuando || null });
  }
  for (const a of atributos) {
    if (firmadas.has(claveDe(a.texto))) continue;
    hallazgos.push({ tipo: 'atributo', donde: a.donde, texto: a.texto, sinFirma: [a.texto], palabrasNuevas: nuevas(a.texto) });
  }
  return hallazgos;
}

/** El vocabulario de la página firmada, en minúsculas: sólo para el informe («palabras nuevas»), nunca para juzgar. */
export function vocabularioDe(extraccion) {
  const v = new Set();
  for (const u of extraccion.unidades.values()) for (const p of palabrasDe(u.texto)) v.add(p.toLowerCase());
  for (const a of extraccion.atributos.values()) for (const p of palabrasDe(a.texto)) v.add(p.toLowerCase());
  return v;
}
