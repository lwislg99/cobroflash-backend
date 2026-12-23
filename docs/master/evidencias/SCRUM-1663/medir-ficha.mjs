// SCRUM-1663 · SCRUM-1665 · SCRUM-1741 · la ficha del albarán en yaqu.app, con la cuenta +qa (merchant 46).
// SÓLO GET: cualquier otro método se aborta y se cuenta. Si la sesión no es la del 46, PARA sin medir.
// Uso: node medir-ficha.mjs <carpeta-salida> [--rama <raiz-del-arbol>] [--real <idAlbaran>]
//   sin --rama: lo que hay hoy en producción. Con --rama: los dos JS y la hoja salen del árbol.
//   sin --real: el albarán lo pone este fichero (firmado en parte y sin título de trabajo), no se escribe nada.
//   con --real: el albarán de verdad de la cuenta QA, tal como lo sirve el servidor.
// Mide: ① x del título frente a x del primer botón ② la píldora del estado ③ la primaria
//       ④ si las divisorias del lateral van de borde a borde ⑤ si sale la fila «Trabajo».
import { createRequire } from 'node:module';
import fs from 'node:fs';
import path from 'node:path';
const require = createRequire('C:/Users/Admin/AppData/Local/npm-cache/_npx/e41f203b7505f1fb/node_modules/');
const { chromium } = require('playwright-core');
const arg = (n) => { const i = process.argv.indexOf(n); return i > 0 ? process.argv[i + 1] : null; };
const OUT = process.argv[2];
const RAIZ = arg('--rama');
const REAL = arg('--real');
const DE_LA_RAMA = ['js/albaranDetailView.js', 'js/albaranesView.js', 'css/styles.css'];
const base = {
  id: 999001, numero: 'AB260006', modoValoracion: 'VALORADO', ocultarPreciosEnDocumento: false, quote: null, invoiceId: null,
  customer: { name: 'Marta Prieto' }, fecha: '2026-12-08T10:00:00.000Z',
  lineas: [{ concepto: 'Tubería PVC 110 mm', cantidad: 12.5, unidad: 'ml', precioUnitario: 38.4 }],
  totales: { base: 480, total: 580.8 }, notas: null, docHeaderText: null, enviadoParaFirma: false,
  entregaParaFirmar: { estado: 'nunca_enviado', fallo: null, at: null }, firmaToken: null,
};
const CASOS = REAL ? { [`real-${REAL}`]: null } : {
  borrador: { ...base, estado: 'borrador', estadoFacturacion: 'sin_facturar', pendientes: [], job: { id: 1, titulo: 'Reforma del baño', direccion: 'C/ Mayor, 3' } },
  'firmado-parcial-sin-titulo': { ...base, estado: 'firmado', estadoFacturacion: 'parcial', pendientes: [{ pendiente: 2 }, { pendiente: 1 }], job: { id: 1, titulo: null, direccion: 'C/ Mayor, 3' } },
};
const cookie = fs.readFileSync('C:/Users/Admin/.yaqu-qa-sesion.txt', 'utf8').trim().replace(/^pf_session=/, '').split(';')[0];
fs.mkdirSync(OUT, { recursive: true });

function medir() {
  const q = (s) => document.querySelector(s);
  const x = (e) => (e ? Math.round(e.getBoundingClientRect().x * 10) / 10 : null);
  const boton = q('.job-doc-toolbar button');
  const pill = q('.detail-page .status-pill');
  const prim = q('.job-doc-toolbar .btn-primary');
  const rail = q('.albaran-rail');
  const cs = (e) => (e ? getComputedStyle(e) : null);
  return {
    xTitulo: x(q('.detail-page h2')), xPrimerBoton: x(boton), docScrollW: document.scrollingElement.scrollWidth, vw: innerWidth,
    marcas: [...document.querySelectorAll('.detail-page .status-pill, .detail-page .badge')].map((e) => `${e.textContent.trim()}|${e.className}|${cs(e).backgroundColor}`),
    pildora: pill && cs(pill).backgroundColor,
    primaria: prim && { texto: prim.textContent.trim(), clases: prim.className, alto: Math.round(prim.getBoundingClientRect().height * 10) / 10, letra: cs(prim).fontSize, fondo: cs(prim).backgroundColor },
    filas: rail && [...rail.children].map((f) => ({ rotulo: f.firstElementChild?.textContent.trim(), deBordeABorde: Math.abs(f.getBoundingClientRect().width - rail.clientWidth) <= 1 })),
  };
}

const browser = await chromium.launch();
let salida = 0;
try {
  const medidas = [];
  for (const [caso, fixture] of Object.entries(CASOS)) for (const w of [390, 1280]) medidas.push({ caso, fixture, w });
  await Promise.all(medidas.map(async ({ caso, fixture, w }) => {
    const id = REAL || String(fixture.id);
    const ctx = await browser.newContext({ viewport: { width: w, height: 844 }, isMobile: w < 500, hasTouch: w < 500, serviceWorkers: 'block' });
    await ctx.addCookies([{ name: 'pf_session', value: cookie, domain: 'yaqu.app', path: '/', secure: true, httpOnly: true }]);
    try {
      const yo = await (await ctx.request.get('https://yaqu.app/admin/me')).json();
      const merchant = yo.merchantId ?? yo.merchant?.id ?? yo.id;
      if (merchant !== 46) { console.log(JSON.stringify({ caso, w, PARO: `la sesión no es del merchant 46 (es ${merchant})` })); salida = 2; return; }
      const page = await ctx.newPage();
      const cuenta = { deLaRama: [], abortadas: [] };
      await page.route('**/*', (route) => {
        const r = route.request(); const ruta = new URL(r.url()).pathname;
        if (r.method() !== 'GET') { cuenta.abortadas.push(`${r.method()} ${ruta}`); return route.abort(); }
        const json = (d) => route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(d) });
        if (fixture && ruta === `/admin/albaranes/${id}`) return json(fixture);
        if (fixture && ruta === `/admin/albaranes/${id}/fotos`) return json([]);
        const f = RAIZ && DE_LA_RAMA.find((s) => ruta.endsWith(`/${s}`));
        if (f) { cuenta.deLaRama.push(f); return route.fulfill({ status: 200, contentType: f.endsWith('.css') ? 'text/css' : 'application/javascript', body: fs.readFileSync(path.join(RAIZ, 'public/dashboard', f), 'utf8') }); }
        return route.continue();
      });
      await page.goto(`https://yaqu.app/dashboard/#albaran-detail/${id}`, { waitUntil: 'domcontentloaded' });
      await page.waitForSelector('.albaran-rail', { timeout: 40000 });
      await page.waitForTimeout(600);
      const m = await page.evaluate(medir);
      await page.screenshot({ path: `${OUT}/${caso}-${w}.png`, fullPage: true });
      console.log(JSON.stringify({ caso, w, merchant, alineado: Math.abs(m.xTitulo - m.xPrimerBoton) <= 1, ...m, ...cuenta }));
    } catch (e) { salida = 2; console.log(JSON.stringify({ caso, w, CIEGO: String(e.message).slice(0, 300) })); }
    await ctx.close();
  }));
} finally { await browser.close(); }
process.exitCode = salida;
