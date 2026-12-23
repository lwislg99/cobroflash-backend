// scripts/guard-lista-de-espera.mjs — SCRUM-2063 ④ · LA LISTA DE ESPERA, MEDIDA EN NAVEGADOR.
//
// Uso:  npm run guard:lista-de-espera
//       ESPERA_CAPTURAS=<carpeta> npm run guard:lista-de-espera   (deja una foto por caso y momento)
//
// ── QUÉ SE MIDE ──────────────────────────────────────────────────────────────────────────────
// `npm test` (tests/scrum2063-lista-de-espera-pantalla.test.mjs) comprueba QUÉ se pinta y QUÉ se manda, en
// un DOM de mentira. Lo que solo existe con un navegador de verdad se mide aquí:
//
// LA PÁGINA DEL CLIENTE (`/espera/:token`), con lo REAL de dist/: el HTML de `paginaDeEspera`, el guion
// `ESPERA_JS` y el CSS `ESPERA_CSS`. Lo único doblado es el servidor de las cuatro rutas de la llave, que
// aquí GUARDA lo que recibe para poder medirlo.
//   🔴 A · la foto que sube el navegador es JPEG y su lado largo mide 1600 px como mucho: una apaisada de
//          4000×3000 llega a 1600×1200, una vertical de 3000×4000 a 1200×1600, y una de 800×600 NO crece.
//   🔴 B · cada foto subida sale como miniatura y la miniatura carga.
//   🔴 C · «Es urgente» abre el motivo; «Guardar» manda `{urgente:true, motivo}` y la página dice P24.
//   🔴 D · los objetivos del dedo miden 44 px de alto o más (Añadir fotos, Guardar, Escribir, Es urgente, Privacidad).
//   🔴 E · nada se sale por la derecha (sin desplazamiento horizontal).
//   🔴 F · Una Sola Voz: UN botón verde en la página.
//
// EL PANEL (Solicitudes), con lo REAL de public/: `api.js`, `modalHeader.js`, `quoteRequestsView.js` y las
// hojas del índice del panel. Lo único doblado es `apiRequest`.
//   🔴 G · «+ Apuntar en espera» está, y a 390 mide 44 px o más.
//   🔴 H · la tarjeta urgente lleva su bloque (marca, motivo y datos) y sus dos acciones de admin.
//   🔴 I · el modal «Apuntar en espera» cabe a lo ancho, y a 390 «Cancelar» y «Apuntar» miden 44 px o más.
//   🔴 E · tampoco aquí se sale nada por la derecha.
//
// ⚠️ LO QUE NO MIDE, declarado: la cámara del móvil (se sube un fichero), HEIC (lo decodifica o no el
// navegador del cliente), el teclado en pantalla, ni un navegador que no sea Chromium.
//
// ── SUELO ────────────────────────────────────────────────────────────────────────────────────
// Sin dist/ (falta `npm run build`), sin letra web cargada, o si la página o el panel no pintan sus
// piezas, el caso es CIEGO (2): «no hay botón» no significa nada si no se pintó nada.
// Salidas: 0 de acuerdo · 1 hallazgo · 2 no supe medir.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import http from 'node:http';
import { fileURLToPath } from 'node:url';
import puppeteer from 'puppeteer-core';
import { veredictoDe } from './_hallazgos-y-ciegos.mjs';
import { lanzarNavegador } from './_navegador.mjs';
import { levantarServidor } from './_servidor.mjs';
import { enlacesDelPanel, TIPOS_DE_FUENTE, esperarFuentes, cegueraDeLaFuente, decirFuente } from './_hojas-del-panel.mjs';

// El catálogo del meta-guard (SCRUM-1798c): cada mutación tiene que hacer salir 1 a este guard con una
// línea que diga `cae`. Las de un `.ts` llegan a dist/ por el meta-guard (SCRUM-763), que es lo que se sirve.
export const MUTACIONES_QUE_ME_TUMBAN = [
  {
    // A · la foto sube sin reducir.
    fichero: 'src/modules/quoteRequests/app/routes/esperaNavegador.ts',
    de: 'var k=Math.min(1,D.ladoMax/Math.max(w,h));',
    a: 'var k=1;',
    cae: 'tenía que llegar a 1600×1200',
  },
  {
    // D · «Es urgente» por debajo de 44 px.
    fichero: 'src/modules/quoteRequests/app/routes/esperaEstilo.ts',
    de: '.espera-interruptor{display:flex;align-items:center;gap:12px;min-height:44px;',
    a: '.espera-interruptor{display:flex;align-items:center;gap:12px;',
    cae: '«Es urgente» mide',
  },
  {
    // I · los dos botones del modal en `btn-sm`, a la vez: en la fila flex se estiran al más alto.
    fichero: 'public/dashboard/js/quoteRequestsView.js',
    de: 'class="btn-ghost" id="\' + prefijo + \'-cancelar">Cancelar</button>\' +\n          \'<button type="button" class="btn-primary" id="\' + prefijo + \'-ok">',
    a: 'class="btn-ghost btn-sm" id="\' + prefijo + \'-cancelar">Cancelar</button>\' +\n          \'<button type="button" class="btn-primary btn-sm" id="\' + prefijo + \'-ok">',
    cae: '«Cancelar» mide',
  },
];

const RAIZ = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const PUBLIC = path.join(RAIZ, 'public');
const DIST = path.join(RAIZ, 'dist', 'modules', 'quoteRequests', 'app', 'routes');
const ALTO_MINIMO = 44;
const LADO_MAX = 1600;
const LLAVE = 'c'.repeat(32);

const VENTANAS = [
  { id: '390×844', width: 390, height: 844, movil: true },
  { id: '1280×800', width: 1280, height: 800, movil: false },
];

// Las fotos que se suben: [ancho, alto] → lo que tiene que llegar.
const FOTOS = [
  { id: 'apaisada 4000×3000', w: 4000, h: 3000, llega: [1600, 1200] },
  { id: 'vertical 3000×4000', w: 3000, h: 4000, llega: [1200, 1600] },
  { id: 'pequeña 800×600', w: 800, h: 600, llega: [800, 600] },
];

// Los rechazos firmados que pinta la página (P14, P15, P16, P25, P27): aquí solo se PINTAN; quien juzga
// los textos es el test de la tanda. No se importan de `esperaPublic.routes.js` porque arrastra la base.
const RECHAZOS = {
  noSeSubio: 'No se ha podido subir la foto. Inténtalo de nuevo.',
  tope: 'Has llegado al máximo de 10 fotos.',
  soloFotos: 'Solo se pueden subir fotos.',
  noSeGuardo: 'No se pudo guardar. Inténtalo de nuevo.',
  yaAtendido: 'Fontanería de Prueba ya ha atendido este aviso.',
};

const hallazgos = [];
const ciegos = [];
const filas = [];
const letras = new Set();

async function deDist(nombre) {
  const f = path.join(DIST, nombre);
  if (!fs.existsSync(f)) return null;
  const m = await import('file://' + f.replace(/\\/g, '/'));
  return m.default && !m.paginaDeEspera && !m.ESPERA_JS && !m.ESPERA_CSS ? m.default : m;
}

const pagina = await deDist('esperaPagina.js');
const guion = await deDist('esperaNavegador.js');
const estilo = await deDist('esperaEstilo.js');
if (!pagina?.paginaDeEspera || !guion?.ESPERA_JS || !estilo?.ESPERA_CSS) {
  ciegos.push('no está la página en dist/ (esperaPagina.js, esperaNavegador.js, esperaEstilo.js): ¿falta `npm run build`?');
}
let HOJAS = null;
try { HOJAS = enlacesDelPanel(PUBLIC); } catch (e) { ciegos.push('no supe sacar las hojas del panel: ' + String(e && e.message ? e.message : e)); }
if (ciegos.length) {
  const v = veredictoDe({ hallazgos, ciegos });
  console.error(`\n  🔴 NO SUPE MEDIR: ${ciegos.join(' · ')}\n\n  ${v.linea}\n`);
  process.exit(v.codigo);
}

// ── El servidor doblado de la llave: guarda lo que recibe ────────────────────────────────────
const estado = { fotos: [], recibidas: [], urgente: null, motivo: null, urgenciasRecibidas: [] };
function vista() {
  return {
    negocio: { nombre: 'Fontanería de Prueba', logoUrl: null, whatsapp: '+34000000999' },
    descripcion: 'Gotea el grifo de la cocina (prueba)',
    visita: { desde: '2027-01-12', hasta: '2027-01-15' },
    visitaActualizadaAt: '2027-01-08T10:00:00.000Z',
    urgente: estado.urgente, motivo: estado.motivo,
    fotos: estado.fotos.length, fotosMax: 10, cerrada: false,
  };
}
function medidasDeJpeg(b) {
  if (!(b[0] === 0xff && b[1] === 0xd8)) return null;
  let i = 2;
  while (i + 9 < b.length) {
    if (b[i] !== 0xff) { i++; continue; }
    const marca = b[i + 1];
    if (marca >= 0xc0 && marca <= 0xc3) return { alto: b.readUInt16BE(i + 5), ancho: b.readUInt16BE(i + 7) };
    i += 2 + b.readUInt16BE(i + 2);
  }
  return null;
}
function leerCuerpo(req) {
  return new Promise((ok) => { const t = []; req.on('data', (c) => t.push(c)); req.on('end', () => ok(Buffer.concat(t).toString('utf8'))); });
}
const SOLICITUDES = [
  { id: 41, status: 'pending', description: 'Gotea el grifo de la cocina y ya ha mojado el suelo del pasillo (prueba)', createdAt: new Date(Date.now() - 5 * 86400000).toISOString(),
    urgente: true, urgenteMotivo: 'sale agua sin parar', visitaDesde: '2027-01-12', visitaHasta: '2027-01-15',
    customer: { id: 1, name: 'Clienta de Prueba Uno', phone: null, mobile: '+34000000101', email: 'uno@example.com' },
    attachments: [{ id: 1, url: '/x/1', kind: 'photo' }, { id: 2, url: '/x/2', kind: 'photo' }] },
  { id: 42, status: 'pending', description: 'Calentador que no enciende (prueba)', createdAt: new Date().toISOString(),
    urgente: null, urgenteMotivo: null, visitaDesde: null, visitaHasta: null,
    customer: { id: 2, name: 'Cliente de Prueba Dos', phone: null, mobile: null, email: 'dos@example.com' }, attachments: [] },
];
function htmlDelPanel() {
  const leer = (f) => fs.readFileSync(path.join(PUBLIC, 'dashboard', 'js', f), 'utf8');
  return `<!doctype html><html lang="es"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
${HOJAS}
</head><body><div class="layout"><div class="main"><div id="vista"></div></div></div>
<script>${leer('api.js')}</script>
<script>${leer('modalHeader.js')}</script>
<script>${leer('quoteRequestsView.js')}</script>
<script>
  window.appUserRole = 'admin';
  window.apiRequest = async function (url) {
    if (/^\\/admin\\/quote-requests\\?/.test(String(url))) return ${JSON.stringify(SOLICITUDES)};
    if (String(url) === '/admin/me') return { merchantName: 'Fontanería de Prueba', merchantNegocio: 'Fontanería de Prueba' };
    return {};
  };
</script></body></html>`;
}

const srv = http.createServer(async (req, res) => {
  try {
    // La ruta, sin la consulta (`?v=…`). A mano y sin `new URL`: su error llevaría la cadena dentro (SCRUM-414).
    const p = String(req.url || '').split('?')[0];
    const enviar = (codigo, tipo, cuerpo) => { res.writeHead(codigo, { 'content-type': tipo }); res.end(cuerpo); };
    const json = (codigo, d) => enviar(codigo, 'application/json; charset=utf-8', JSON.stringify(d));
    if (p === '/espera/js/espera.js') return enviar(200, 'application/javascript; charset=utf-8', guion.ESPERA_JS);
    if (p === '/espera/css/espera.css') return enviar(200, 'text/css; charset=utf-8', estilo.ESPERA_CSS);
    if (p === `/espera/${LLAVE}`) return enviar(200, 'text/html; charset=utf-8', pagina.paginaDeEspera(LLAVE, vista(), RECHAZOS, 'Europe/Madrid'));
    if (p === `/espera/${LLAVE}/datos`) return json(200, vista());
    const foto = p.match(new RegExp(`^/espera/${LLAVE}/fotos/(\\d+)$`));
    if (foto) { const b = estado.fotos[Number(foto[1]) - 1]; return b ? enviar(200, 'image/jpeg', b) : json(404, {}); }
    if (p === `/espera/${LLAVE}/fotos` && req.method === 'POST') {
      const d = JSON.parse(await leerCuerpo(req));
      const base64 = String(d.data || '').replace(/^data:[^,]*,/, '');
      const b = Buffer.from(base64, 'base64');
      estado.recibidas.push({ mime: d.mime, prefijo: String(d.data || '').slice(0, 23), medidas: medidasDeJpeg(b), bytes: b.length });
      estado.fotos.push(b);
      return json(201, { fotos: estado.fotos.length });
    }
    if (p === `/espera/${LLAVE}/urgente` && req.method === 'POST') {
      const d = JSON.parse(await leerCuerpo(req));
      estado.urgenciasRecibidas.push(d);
      estado.urgente = d.urgente === true; estado.motivo = d.urgente ? d.motivo : null;
      return json(200, { urgente: estado.urgente, motivo: estado.motivo });
    }
    if (p === '/__panel.html') return enviar(200, 'text/html; charset=utf-8', htmlDelPanel());
    // Las fotos de las tarjetas del panel (`attachments[].url`): la primera foto de prueba.
    if (/^\/x\/\d+$/.test(p) && FOTOS[0].ruta) return enviar(200, 'image/png', fs.readFileSync(FOTOS[0].ruta));
    const f = path.join(PUBLIC, decodeURIComponent(p).replace(/^\//, ''));
    if (f.startsWith(PUBLIC) && fs.existsSync(f) && fs.statSync(f).isFile()) {
      const ext = path.extname(f);
      return enviar(200, TIPOS_DE_FUENTE[ext] || (ext === '.css' ? 'text/css' : ext === '.js' ? 'text/javascript' : 'application/octet-stream'), fs.readFileSync(f));
    }
    return json(404, {});
  } catch (e) {
    res.writeHead(500); res.end(String(e && e.message));
  }
});
const PUERTO = await levantarServidor(srv, Number(process.env.ESPERA_PUERTO || 0));
const BASE = `http://127.0.0.1:${PUERTO}`;

// ── Lo que corre dentro de la página (en cadenas) ────────────────────────────────────────────
const MEDIR_PAGINA = new Function(`
  var caja = function (e) { if (!e) return null; var b = e.getBoundingClientRect(); return { h: b.height, w: b.width, der: b.right }; };
  var verde = Array.prototype.slice.call(document.querySelectorAll('button, a')).filter(function (e) {
    var c = getComputedStyle(e).backgroundColor; return e.offsetParent !== null && /rgb\\(22, 163, 74\\)/.test(c);
  });
  var miniaturas = Array.prototype.slice.call(document.querySelectorAll('#espera-fotos img'));
  return {
    ventana: window.innerWidth, ancho: document.documentElement.scrollWidth,
    anadir: caja(document.getElementById('espera-anadir')),
    guardar: caja(document.getElementById('espera-guardar')),
    escribir: caja(document.querySelector('.espera-boton--wa')),
    interruptor: caja(document.querySelector('.espera-interruptor')),
    privacidad: caja(document.querySelector('#espera-pie a')),
    motivoVisible: !document.getElementById('espera-motivo-caja').hidden,
    contador: (document.getElementById('espera-contador') || {}).textContent,
    estadoUrgencia: (document.getElementById('espera-urgencia-estado') || {}).textContent,
    estadoFotos: (document.getElementById('espera-fotos-estado') || {}).textContent,
    verdes: verde.length,
    miniaturas: miniaturas.length,
    cargadas: miniaturas.filter(function (i) { return i.complete && i.naturalWidth > 0; }).length,
  };
`);
const IMAGEN = new Function('w', 'h', `
  var c = document.createElement('canvas'); c.width = w; c.height = h;
  var g = c.getContext('2d');
  var gr = g.createLinearGradient(0, 0, w, h); gr.addColorStop(0, '#16a34a'); gr.addColorStop(1, '#22d3ee');
  g.fillStyle = gr; g.fillRect(0, 0, w, h);
  g.fillStyle = '#ffffff'; g.font = Math.round(h / 8) + 'px sans-serif'; g.fillText(w + 'x' + h, w / 10, h / 2);
  return c.toDataURL('image/png');
`);
/** Monta Solicitudes de verdad y espera a su primera tarjeta. Devuelve null o por qué no se pudo. */
const MONTAR_PANEL = new Function(`
  if (typeof renderQuoteRequestsView !== 'function') return Promise.resolve('no existe renderQuoteRequestsView');
  return Promise.resolve(renderQuoteRequestsView(document.getElementById('vista'))).then(function () {
    return new Promise(function (listo) {
      var vueltas = 0;
      (function mirar() {
        if (document.querySelector('[data-solicitud]')) return listo(null);
        if (++vueltas > 40) return listo('Solicitudes no pinta ninguna tarjeta');
        setTimeout(mirar, 25);
      })();
    });
  });
`);
const ABRIR_APUNTAR = new Function(`
  var b = Array.prototype.slice.call(document.querySelectorAll('button')).filter(function (x) { return x.textContent.trim() === '+ Apuntar en espera'; })[0];
  if (b) b.click();
  return Promise.all(document.getAnimations().map(function (a) { return a.finished.catch(function () {}); }));
`);
const BOTONES_A_LA_VISTA = new Function(`
  var o = Array.prototype.slice.call(document.querySelectorAll('.modal-overlay')).pop();
  var b = o && o.querySelector('.qr-espera-botones');
  if (b) b.scrollIntoView({ block: 'end', behavior: 'instant' });
`);
const SUBIDA_ACABADA = new Function('n', `
  var b = document.getElementById('espera-anadir');
  return document.querySelectorAll('#espera-fotos img').length >= n && !!b && !b.disabled;
`);
const URGENCIA_CONTESTADA = new Function(`
  var e = document.getElementById('espera-urgencia-estado');
  return !!e && e.textContent !== '';
`);
const FOTOS_CARGADAS = new Function('selector', `
  return Array.prototype.every.call(document.querySelectorAll(selector), function (i) { return i.complete; });
`);
const MEDIR_PANEL = new Function(`
  var caja = function (e) { if (!e) return null; var b = e.getBoundingClientRect(); return { h: b.height, w: b.width, der: b.right, izq: b.left }; };
  var boton = function (t, dentro) { return Array.prototype.slice.call((dentro || document).querySelectorAll('button')).filter(function (b) { return b.textContent.trim() === t; })[0] || null; };
  var t41 = document.querySelector('[data-solicitud="41"]');
  var modal = Array.prototype.slice.call(document.querySelectorAll('.modal-overlay')).pop() || null;
  var tarjetaModal = modal ? modal.querySelector('.modal') : null;
  return {
    ventana: window.innerWidth, ancho: document.documentElement.scrollWidth,
    apuntar: caja(boton('+ Apuntar en espera')),
    tarjetas: document.querySelectorAll('[data-solicitud]').length,
    bloque: !!(t41 && t41.querySelector('.solicitud-espera .solicitud-urgente') && t41.querySelector('.solicitud-motivo') && t41.querySelectorAll('.solicitud-dato').length === 3),
    accionesAdmin: !!(t41 && boton('Cambiar fecha', t41) && boton('Mandar enlace por mi WhatsApp', t41)),
    modal: tarjetaModal ? caja(tarjetaModal) : null,
    cancelar: modal ? caja(boton('Cancelar', modal)) : null,
    apuntarModal: modal ? caja(boton('Apuntar', modal)) : null,
  };
`);

async function foto(pag, caso, momento, entera = false) {
  const carpeta = process.env.ESPERA_CAPTURAS;
  if (!carpeta) return;
  fs.mkdirSync(carpeta, { recursive: true });
  const nombre = caso.normalize('NFD').replace(/[^\w×]+/g, '-').replace(/×/g, 'x').replace(/^-|-$/g, '').toLowerCase();
  await pag.screenshot({ path: path.join(carpeta, `${nombre}-${momento}.png`), fullPage: entera });
}
const px = (n) => Math.round(n);
const bajo = (c) => !c || c.h < ALTO_MINIMO - 0.5;

const TMP = fs.mkdtempSync(path.join(os.tmpdir(), 'yaqu-espera-'));
let navegador;
try {
  navegador = await lanzarNavegador(puppeteer, { headless: 'new', args: ['--disable-dev-shm-usage'] });

  // Las fotos de prueba, pintadas por el propio navegador (PNG sin comprimir de verdad: pesan).
  const fabrica = await navegador.newPage();
  await fabrica.goto(`${BASE}/__panel.html`, { waitUntil: 'load' });
  await esperarFuentes(fabrica); // el texto pintado en las fotos, con la letra ya cargada
  for (const f of FOTOS) {
    const data = await fabrica.evaluate(IMAGEN, f.w, f.h);
    f.ruta = path.join(TMP, `${f.w}x${f.h}.png`);
    fs.writeFileSync(f.ruta, Buffer.from(data.replace(/^data:[^,]*,/, ''), 'base64'));
  }
  await fabrica.close();

  for (const v of VENTANAS) {
    // ── LA PÁGINA ──
    const caso = `pagina · ${v.id}`;
    Object.assign(estado, { fotos: [], recibidas: [], urgente: null, motivo: null, urgenciasRecibidas: [] });
    const pag = await navegador.newPage();
    const errores = [];
    pag.on('pageerror', (e) => errores.push(String(e.message).slice(0, 140)));
    try {
      await pag.setViewport({ width: v.width, height: v.height, isMobile: v.movil, hasTouch: v.movil });
      await pag.goto(`${BASE}/espera/${LLAVE}`, { waitUntil: 'load' });
      const fuente = await esperarFuentes(pag);
      const sinLetra = cegueraDeLaFuente(fuente, caso) || (fuente.cargadas > 0 ? null : `SIN LETRA WEB en ${caso}`);
      if (sinLetra) { ciegos.push(sinLetra); continue; }
      letras.add(decirFuente(fuente));
      const m0 = await pag.evaluate(MEDIR_PAGINA);
      if (!m0.anadir || !m0.guardar || !m0.interruptor) { ciegos.push(`${caso} → la página no pinta «Añadir fotos», «Guardar» o «Es urgente»`); continue; }
      await foto(pag, caso, '1-al-abrir', true);

      const mal = [];
      // A y B · subir las tres fotos, una a una, por el campo de verdad.
      const campo = await pag.$('#espera-archivo');
      for (const f of FOTOS) {
        const antes = estado.recibidas.length;
        await campo.uploadFile(f.ruta);
        // Como una persona: la siguiente se elige cuando «Añadir fotos» vuelve a estar disponible.
        await pag.waitForFunction(SUBIDA_ACABADA, { timeout: 15000 }, antes + 1).catch(() => {});
        const r = estado.recibidas[antes];
        if (!r) { mal.push(`A · la ${f.id} no llegó al servidor`); continue; }
        if (r.mime !== 'image/jpeg' || !r.prefijo.startsWith('data:image/jpeg')) mal.push(`A · la ${f.id} llega como ${r.mime} / ${r.prefijo}`);
        const md = r.medidas;
        if (!md) mal.push(`A · la ${f.id} no es un JPEG que se pueda leer`);
        else if (Math.max(md.ancho, md.alto) > LADO_MAX || md.ancho !== f.llega[0] || md.alto !== f.llega[1]) {
          mal.push(`A · la ${f.id} llega a ${md.ancho}×${md.alto}; tenía que llegar a ${f.llega.join('×')}`);
        }
      }
      await pag.waitForFunction(FOTOS_CARGADAS, { timeout: 10000 }, '#espera-fotos img').catch(() => {});
      const m1 = await pag.evaluate(MEDIR_PAGINA);
      if (m1.miniaturas !== FOTOS.length || m1.cargadas !== FOTOS.length) mal.push(`B · ${m1.miniaturas} miniaturas (${m1.cargadas} cargadas) de ${FOTOS.length} fotos subidas`);
      await foto(pag, caso, '2-con-fotos', true);

      // C · la urgencia.
      await pag.click('.espera-interruptor');
      const m2 = await pag.evaluate(MEDIR_PAGINA);
      if (!m2.motivoVisible) mal.push('C · «Es urgente» no abre el motivo');
      await pag.type('#espera-motivo', 'sale agua');
      await pag.click('#espera-guardar');
      await pag.waitForFunction(URGENCIA_CONTESTADA, { timeout: 5000 }).catch(() => {});
      const m3 = await pag.evaluate(MEDIR_PAGINA);
      const u = estado.urgenciasRecibidas.at(-1);
      if (!u || u.urgente !== true || u.motivo !== 'sale agua') mal.push(`C · «Guardar» manda ${JSON.stringify(u)}`);
      if (m3.estadoUrgencia !== '✓ Guardado.') mal.push(`C · después de guardar, la página dice «${m3.estadoUrgencia}»`);
      if (m3.contador !== '9/280') mal.push(`C · el contador dice «${m3.contador}»`);
      await foto(pag, caso, '3-urgente-guardado', true);

      // D, E y F.
      for (const [nombre, c] of [['Añadir fotos', m3.anadir], ['Guardar', m3.guardar], ['Escribir a…', m3.escribir], ['Es urgente', m3.interruptor], ['Privacidad', m3.privacidad]]) {
        if (bajo(c)) mal.push(`D · «${nombre}» mide ${c ? px(c.h) : '—'} px de alto (mínimo ${ALTO_MINIMO})`);
      }
      if (m3.ancho > m3.ventana + 0.5) mal.push(`E · la página mide ${m3.ancho} px de ancho en una ventana de ${m3.ventana}`);
      if (m3.verdes !== 1) mal.push(`F · hay ${m3.verdes} botones verdes en la página (Una Sola Voz: uno)`);
      if (errores.length) mal.push('errores de página: ' + errores.join(' | '));
      const tam = estado.recibidas.map((r) => (r.medidas ? `${r.medidas.ancho}×${r.medidas.alto} (${Math.round(r.bytes / 1024)} KB)` : '?')).join(', ');
      filas.push({ id: caso, ok: !mal.length, resumen: `fotos llegadas ${tam} · miniaturas ${m1.cargadas}/${m1.miniaturas} · Añadir ${px(m3.anadir.h)} · Guardar ${px(m3.guardar.h)} · Escribir ${m3.escribir ? px(m3.escribir.h) : '—'} · Es urgente ${px(m3.interruptor.h)} · Privacidad ${m3.privacidad ? px(m3.privacidad.h) : '—'} px · ancho ${m3.ancho}/${m3.ventana}` });
      if (mal.length) hallazgos.push({ id: caso, mal });
    } finally {
      await pag.close();
    }

    // ── EL PANEL ──
    const casoP = `panel · ${v.id}`;
    const pp = await navegador.newPage();
    const erroresP = [];
    pp.on('pageerror', (e) => erroresP.push(String(e.message).slice(0, 140)));
    try {
      await pp.setViewport({ width: v.width, height: v.height, isMobile: v.movil, hasTouch: v.movil });
      await pp.goto(`${BASE}/__panel.html`, { waitUntil: 'load' });
      const fuente = await esperarFuentes(pp);
      const sinLetra = cegueraDeLaFuente(fuente, casoP) || (fuente.cargadas > 0 ? null : `SIN LETRA WEB en ${casoP}`);
      if (sinLetra) { ciegos.push(sinLetra); continue; }
      const fatal = await pp.evaluate(MONTAR_PANEL);
      if (fatal) { ciegos.push(`${casoP} → ${fatal}`); continue; }
      const p0 = await pp.evaluate(MEDIR_PANEL);
      if (p0.tarjetas !== SOLICITUDES.length) { ciegos.push(`${casoP} → pinta ${p0.tarjetas} tarjetas de ${SOLICITUDES.length}`); continue; }
      await pp.waitForFunction(FOTOS_CARGADAS, { timeout: 5000 }, '[data-solicitud] img').catch(() => {});
      await foto(pp, casoP, '1-lista', true);
      const mal = [];
      if (!p0.apuntar) mal.push('G · no está «+ Apuntar en espera»');
      else if (v.movil && bajo(p0.apuntar)) mal.push(`G · «+ Apuntar en espera» mide ${px(p0.apuntar.h)} px de alto a ${v.id}`);
      if (!p0.bloque) mal.push('H · la tarjeta urgente no lleva marca, motivo y sus tres datos');
      if (!p0.accionesAdmin) mal.push('H · la tarjeta no lleva «Cambiar fecha» y «Mandar enlace por mi WhatsApp»');
      if (p0.ancho > p0.ventana + 0.5) mal.push(`E · el panel mide ${p0.ancho} px de ancho en una ventana de ${p0.ventana}`);

      // El modal entra con una animación corta: se mide y se fotografía cuando ha terminado.
      await pp.evaluate(ABRIR_APUNTAR);
      await new Promise((r) => setTimeout(r, 250));
      const p1 = await pp.evaluate(MEDIR_PANEL);
      if (!p1.modal) mal.push('I · «+ Apuntar en espera» no abre el modal');
      else {
        if (p1.modal.izq < -0.5 || p1.modal.der > p1.ventana + 0.5) mal.push(`I · el modal va de x=${px(p1.modal.izq)} a x=${px(p1.modal.der)} en una ventana de ${p1.ventana}`);
        if (v.movil && (bajo(p1.cancelar) || bajo(p1.apuntarModal))) mal.push(`I · a ${v.id}, «Cancelar» mide ${p1.cancelar ? px(p1.cancelar.h) : '—'} y «Apuntar» ${p1.apuntarModal ? px(p1.apuntarModal.h) : '—'} px`);
      }
      await foto(pp, casoP, '2-modal-apuntar');
      // Lo de abajo del modal (en el móvil, la hoja se desplaza): los dos botones a la vista.
      await pp.evaluate(BOTONES_A_LA_VISTA);
      await foto(pp, casoP, '3-modal-apuntar-abajo');
      if (erroresP.length) mal.push('errores de página: ' + erroresP.join(' | '));
      filas.push({ id: casoP, ok: !mal.length, resumen: `«+ Apuntar» ${p0.apuntar ? px(p0.apuntar.h) : '—'} px · modal ${p1.modal ? px(p1.modal.w) : '—'} px · Cancelar/Apuntar ${p1.cancelar ? px(p1.cancelar.h) : '—'}/${p1.apuntarModal ? px(p1.apuntarModal.h) : '—'} px · ancho ${p0.ancho}/${p0.ventana}` });
      if (mal.length) hallazgos.push({ id: casoP, mal });
    } finally {
      await pp.close();
    }
  }
} finally {
  if (navegador) await navegador.close();
  srv.close();
  fs.rmSync(TMP, { recursive: true, force: true });
}

const ESPERADOS = VENTANAS.length * 2;
console.log('');
console.log('  SCRUM-2063 ④ · LA LISTA DE ESPERA EN NAVEGADOR (página /espera/:token de dist/ y Solicitudes de public/)');
console.log(`  POBLACIÓN: ${ESPERADOS} casos (página y panel × ${VENTANAS.map((v) => v.id).join(', ')}) · medidos ${filas.length}`);
console.log(`  LETRA: ${[...letras].join(' ‖ ') || '(ningún caso llegó a medir)'}`);
for (const f of filas) console.log(`   ${f.ok ? '✔' : '🔴'} ${f.id} · ${f.resumen}`);
if (filas.length + ciegos.length < ESPERADOS) ciegos.push(`se juzgaron ${filas.length + ciegos.length} casos de ${ESPERADOS}`);
if (ciegos.length) {
  console.error('\n  🔴 NO SUPE MEDIR — esto NO es «de acuerdo»:\n');
  for (const c of ciegos) console.error('     · ' + c);
}
if (hallazgos.length) {
  console.error(`\n  🔴 ${hallazgos.length} DE ${ESPERADOS} CASOS NO SE COMPORTAN COMO DEBEN:\n`);
  for (const h of hallazgos) {
    console.error(`     [${h.id}]`);
    for (const m of h.mal) console.error('       · ' + m);
  }
}
const veredicto = veredictoDe({ hallazgos, ciegos });
if (veredicto.codigo !== 0) {
  console.error('\n  ' + veredicto.linea + '\n');
  process.exit(veredicto.codigo);
}
console.log(`\n  ✔ los ${ESPERADOS} casos: fotos a ${LADO_MAX} px como mucho, miniaturas, urgencia guardada, objetivos de ${ALTO_MINIMO} px, sin desborde y un solo verde.\n`);
