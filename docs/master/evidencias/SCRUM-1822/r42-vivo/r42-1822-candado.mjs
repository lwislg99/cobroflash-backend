// SCRUM-1822 · r42 EN VIVO (método recibo, escrituras cero): el candado del parte FIRMADO dice el
// motivo del servidor, y el BORRADOR lleva «Editar» arriba, que lleva el cursor a la primera casilla.
// Uso: node r42-1822-candado.mjs <raizDelWorktree> <dirSalida> <idBorrador> <idFirmado>
//
// yaqu.app sirve TODO (nada local): se mide lo desplegado. Cuenta +qa (cookie de
// `scripts/qa/sesion-panel.mjs login`).
//  · COTEJO: el sha256 de `parteDetailView.js` y `styles.css` QUE CARGA LA PÁGINA se compara con el del
//    blob de `origin/main` (los dos se pasan por env: BLOB_VISTA y BLOB_CSS, rutas a ficheros sacados con
//    `git show origin/main:<ruta>`). Si no casan, la fila lo dice: se estaría midiendo otro build.
//  · MODO «real»: el GET `/admin/partes/:id` va a prod tal cual y se lee su cuerpo.
//  · MODO «inyectado»: el GET se hace de verdad (fetch con la misma cookie) y en el navegador se le
//    CAMBIA sólo `puedeEditarContenido`: al borrador se le pone `{ ok:false, motivo:<marca> }` y al
//    firmado `{ ok:true }`. Es el control positivo: si la vista copiase una frase propia en vez de
//    leer la del servidor, la marca no saldría; si decidiera el candado por el estado y no por el
//    campo, los papeles no se cruzarían.
//  · TODA petición no-GET al origen se intercepta, NO sale, y se lista (el panel manda
//    `POST /admin/entorno` al cargar: se declara, no se oculta).
//  · Lo único que se pulsa es «Editar», que sólo mueve el foco (no escribe).
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { createRequire } from 'node:module';
import { pathToFileURL } from 'node:url';

const [raizArg, salidaArg, idB, idF] = process.argv.slice(2);
if (!raizArg || !salidaArg || !idB || !idF) {
  console.error('uso: node r42-1822-candado.mjs <raiz> <salida> <idBorrador> <idFirmado>');
  process.exit(2);
}
const raiz = path.resolve(raizArg);
const salida = path.resolve(salidaArg);
const requiere = createRequire(path.join('D:/MILLONARIO/cobroFlash/cobroflash-backend', 'node_modules/'));
const puppeteer = requiere('puppeteer-core');
const { abrirNavegador } = await import(pathToFileURL(path.join(raiz, 'scripts/_banco-lista.mjs')).href);

const sha = (buf) => crypto.createHash('sha256').update(buf).digest('hex');
const blobVista = process.env.BLOB_VISTA ? sha(fs.readFileSync(process.env.BLOB_VISTA)) : null;
const blobCss = process.env.BLOB_CSS ? sha(fs.readFileSync(process.env.BLOB_CSS)) : null;
if (!blobVista || !blobCss) {
  console.error('NO PUDE MIRAR: faltan BLOB_VISTA y/o BLOB_CSS (sin ellos no hay cotejo con main)');
  process.exit(2);
}

const BASE = 'https://yaqu.app';
const cookie = fs.readFileSync('C:/Users/Admin/.yaqu-qa-sesion.txt', 'utf8').trim();
const [cNombre, ...cResto] = cookie.split('=');
fs.mkdirSync(salida, { recursive: true });
const MARCA = 'MARCA R42 1822 · motivo inyectado en el GET «ñ»';
const EDITAR = 'Editar';
const espera = (ms) => new Promise((ok) => setTimeout(ok, ms));

async function getReal(id) {
  const r = await fetch(`${BASE}/admin/partes/${id}`, { headers: { cookie } });
  return { status: r.status, cuerpo: await r.json() };
}

const informe = { cotejo: { blobVista, blobCss }, filas: [] };
const { browser } = await abrirNavegador(puppeteer);
try {
  for (const [ancho, alto] of [[390, 844], [1280, 900]]) {
    for (const [papel, id] of [['borrador', idB], ['firmado', idF]]) {
      for (const modo of ['real', 'inyectado']) {
        const page = await browser.newPage();
        await page.setViewport({ width: ancho, height: alto });
        await page.setCookie({ name: cNombre, value: cResto.join('='), domain: 'yaqu.app', path: '/', secure: true, httpOnly: true });
        await page.setBypassServiceWorker(true);
        await page.setCacheEnabled(false);
        await page.setRequestInterception(true);
        const escrituras = [];
        const servidos = {};
        let cuerpoGet = null;
        let statusGet = null;
        let inyectados = 0;
        page.on('request', async (req) => {
          const u = new URL(req.url());
          if (u.origin === BASE && !['GET', 'HEAD', 'OPTIONS'].includes(req.method())) {
            escrituras.push(`${req.method()} ${u.pathname}`);
            return req.respond({ status: 200, contentType: 'application/json', body: '{}' });
          }
          if (modo === 'inyectado' && u.origin === BASE && req.method() === 'GET' && u.pathname === `/admin/partes/${id}`) {
            const { status, cuerpo } = await getReal(id);
            statusGet = status;
            cuerpoGet = cuerpo;
            const copia = JSON.parse(JSON.stringify(cuerpo));
            copia.puedeEditarContenido = papel === 'borrador' ? { ok: false, motivo: MARCA } : { ok: true };
            inyectados++;
            return req.respond({ status, contentType: 'application/json', body: JSON.stringify(copia) });
          }
          return req.continue();
        });
        page.on('response', async (res) => {
          const u = new URL(res.url());
          if (u.origin !== BASE) return;
          try {
            if (/\/dashboard\/js\/parteDetailView\.js$/.test(u.pathname)) servidos.vista = { url: u.pathname + u.search, sha: sha(await res.buffer()) };
            if (/\/dashboard\/css\/styles\.css$/.test(u.pathname)) servidos.css = { url: u.pathname + u.search, sha: sha(await res.buffer()) };
            if (modo === 'real' && res.request().method() === 'GET' && u.pathname === `/admin/partes/${id}`) {
              statusGet = res.status();
              cuerpoGet = await res.json();
            }
          } catch { /* respuesta sin cuerpo */ }
        });
        const errores = [];
        page.on('pageerror', (e) => errores.push(String(e.message || e)));
        await page.goto(`${BASE}/dashboard/`, { waitUntil: 'networkidle2', timeout: 60000 });
        await page.evaluate((pid) => window.renderAppView('parte-detail', { parteId: Number(pid) }), id);
        await espera(2500);
        const m = await page.evaluate((editarTxt) => {
          const vw = window.innerWidth;
          const caja = (n) => {
            if (!n) return null;
            const r = n.getBoundingClientRect();
            return { x: Math.round(r.left * 10) / 10, y: Math.round(r.top * 10) / 10, w: Math.round(r.width * 10) / 10, h: Math.round(r.height * 10) / 10,
              enPantalla: !n.hidden && r.width > 0 && r.height > 0 && r.left >= 0 && r.right <= vw };
          };
          const cand = document.querySelectorAll('#view-container [data-parte-candado]');
          const edit = document.querySelectorAll('#view-container [data-parte-editar]');
          const c = cand[0] || null;
          const e = edit[0] || null;
          return {
            nCandados: cand.length, nEditar: edit.length,
            candadoTexto: c ? c.textContent : null, candadoCaja: caja(c),
            editarTexto: e ? e.textContent : null, editarCaja: caja(e),
            editarEsBoton: e ? e.tagName === 'BUTTON' && e.type === 'button' : null,
            literalEditarIgual: e ? e.textContent === editarTxt : null,
            casillas: document.querySelectorAll('#view-container [data-parte-campo]').length,
            desborda: document.documentElement.scrollWidth > vw,
          };
        }, EDITAR);
        let foco = null;
        if (m.nEditar === 1) {
          await page.evaluate(() => document.querySelector('#view-container [data-parte-editar]').scrollIntoView({ block: 'center', behavior: 'instant' }));
          await page.click('#view-container [data-parte-editar]');
          await espera(300);
          foco = await page.evaluate(() => {
            const a = document.activeElement;
            const primera = document.querySelector('#view-container [data-parte-campo]');
            return { campo: a ? a.getAttribute('data-parte-campo') : null, esLaPrimera: !!primera && a === primera };
          });
        } else if (m.nCandados === 1) {
          await page.evaluate(() => document.querySelector('#view-container [data-parte-candado]').scrollIntoView({ block: 'center', behavior: 'instant' }));
        }
        await espera(300);
        await page.screenshot({ path: path.join(salida, `r42-1822-${papel}-${modo}-${ancho}.png`) });
        const motivoServidor = cuerpoGet && cuerpoGet.puedeEditarContenido ? cuerpoGet.puedeEditarContenido.motivo ?? null : null;
        const okServidor = cuerpoGet && cuerpoGet.puedeEditarContenido ? cuerpoGet.puedeEditarContenido.ok : null;
        const motivoEsperado = modo === 'inyectado' && papel === 'borrador' ? MARCA : motivoServidor;
        informe.filas.push({
          ancho, papel, id: Number(id), modo, statusGet, estadoServidor: cuerpoGet ? cuerpoGet.estado ?? cuerpoGet.status ?? null : null,
          okServidor, motivoServidor, inyectados,
          cotejoVista: servidos.vista ? servidos.vista.sha === blobVista : 'NO CARGADA', urlVista: servidos.vista ? servidos.vista.url : null,
          cotejoCss: servidos.css ? servidos.css.sha === blobCss : 'NO CARGADA',
          ...m,
          candadoByteAByte: m.candadoTexto === null ? null : m.candadoTexto === motivoEsperado,
          foco, escrituras, errores,
        });
        await page.close();
      }
    }
  }
} finally {
  await browser.close();
}
const out = JSON.stringify(informe, null, 1);
fs.writeFileSync(path.join(salida, 'r42-1822-medida.json'), out + '\n');
console.log(out);
