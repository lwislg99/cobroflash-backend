// SCRUM-1983 · la ficha del albarán en yaqu.app (cuenta QA, merchant 46; NUNCA la 47), antes y después.
// SÓLO GET: cualquier otro método se aborta y se cuenta. serviceWorkers:'block'.
// Uso: node medir-ficha-1983.mjs <carpeta-salida> <idAlbaran> [--despues <raiz-del-arbol>]
// Con --despues, los GET de albaranDetailView.js, albaranActionsRegistry.js y styles.css se contestan
// con los del árbol (la rama sin mergear); todo lo demás, y los datos, de producción.
// Mide: ① si la tabla de líneas DESBORDA su tarjeta (lo que el fundador vio: «Unidad» fuera de
// pantalla) ② dónde cae el rail respecto a las líneas ③ los textos L1/L2 y los botones de la barra.
import { createRequire } from 'node:module';
import fs from 'node:fs';
import path from 'node:path';
const require = createRequire('C:/Users/Admin/AppData/Local/npm-cache/_npx/e41f203b7505f1fb/node_modules/');
const { chromium } = require('playwright-core');
const [OUT, ID] = [process.argv[2], process.argv[3] || '46'];
const iDesp = process.argv.indexOf('--despues');
const RAIZ = iDesp > 0 ? process.argv[iDesp + 1] : null;
const SUSTITUTOS = RAIZ ? {
  '/js/albaranDetailView.js': ['application/javascript', 'public/dashboard/js/albaranDetailView.js'],
  '/js/albaranActionsRegistry.js': ['application/javascript', 'public/dashboard/js/albaranActionsRegistry.js'],
  '/css/styles.css': ['text/css', 'public/dashboard/css/styles.css'],
} : {};
const SUFIJO = RAIZ ? 'despues' : 'antes';
// La sesión de la máquina es del merchant 1 (demo) y no tiene albaranes (medido el 9-dic: `GET
// /admin/albaranes` → 0 filas). No se escribe nada: el albarán lo pone ESTE fichero, con la forma
// del AB260001 del pantallazo (valorado, con precios, conceptos largos y unidades), y se sirve en el
// GET de su ficha. Todo lo demás —HTML, scripts, estilos de main, /admin/me— es producción.
const ESTADO = process.env.ESTADO || 'borrador';
const FIXTURE = {
  id: Number(ID), numero: 'AB260001', estado: ESTADO, modoValoracion: 'VALORADO', ocultarPreciosEnDocumento: false,
  estadoFacturacion: 'sin_facturar', quote: { id: 5, number: 5 }, invoiceId: null,
  job: { id: 76, titulo: 'Reforma del baño — planta 2ª', direccion: 'Calle de Santa Engracia, 112, 4º B, 28003 Madrid' },
  customer: { name: 'Comunidad de Propietarios Santa Engracia 112' },
  pendientes: [], fecha: '2026-12-08T10:00:00.000Z', lugarEntrega: 'Obra',
  lineas: [
    { concepto: 'Sustitución de bajante de fibrocemento por PVC de 110 mm, incluida retirada', cantidad: 12.5, unidad: 'ml', precioUnitario: 38.4 },
    { concepto: 'Mano de obra fontanero oficial 1ª', cantidad: 6, unidad: 'horas', precioUnitario: 32 },
    { concepto: 'Codo 87° PVC', cantidad: 4, unidad: 'ud', precioUnitario: 3.15 },
    { concepto: 'Desplazamiento', cantidad: 1, unidad: 'servicio', precioUnitario: 1234.56 },
  ],
  totales: { base: 1940.32, total: 2347.79 },
  notas: 'Se deja la llave de paso general cerrada.', docHeaderText: null,
  enviadoParaFirma: false, entregaParaFirmar: { estado: 'nunca_enviado', fallo: null, at: null }, firmaToken: null,
};
const cookie = fs.readFileSync('C:/Users/Admin/.yaqu-qa-sesion.txt', 'utf8').trim().replace(/^pf_session=/, '').split(';')[0];
const ANCHOS = [[390, 844, true], [1280, 800, false], [1920, 1080, false]];
fs.mkdirSync(OUT, { recursive: true });

function medir() {
  const r = (e) => { const q = e.getBoundingClientRect(); return { x: Math.round(q.x), y: Math.round(q.y + scrollY), w: Math.round(q.width), h: Math.round(q.height), der: Math.round(q.right) }; };
  const pag = document.querySelector('.detail-page');
  const tabla = document.querySelector('.albaran-lineas__tabla');
  const caja = document.querySelector('.albaran-lineas');
  const rail = document.querySelector('.detail-rail');
  const out = { vw: innerWidth, docScrollW: document.scrollingElement.scrollWidth, pagina: pag && r(pag) };
  if (tabla && caja) {
    const c = r(caja);
    const ths = [...tabla.querySelectorAll('thead th')].map((th) => ({ t: th.textContent.trim(), ...r(th) }));
    out.lineas = { caja: c, tabla: r(tabla), cajaScrollW: caja.scrollWidth, cajaClientW: caja.clientWidth,
      // Una cabecera que acaba más a la derecha que su caja, o que la ventana, es una columna cortada.
      columnasFuera: ths.filter((th) => th.der > Math.min(c.der, innerWidth) + 1).map((th) => th.t), cabeceras: ths.map((th) => `${th.t}:${th.w}`) };
  } else out.lineas = null;
  if (rail) out.rail = { ...r(rail), filas: rail.children.length, debajoDeLineas: !!(caja && r(rail).y >= r(caja).y + r(caja).h - 1), aLaDerecha: !!(caja && r(rail).x >= r(caja).x + r(caja).w - 1) };
  const p = (sel) => { const e = document.querySelector(sel); return e ? e.textContent.trim() : null; };
  out.l1 = p('.albaran-contexto');
  out.l2 = p('.albaran-porque-emitir');
  out.estado = p('.status-pill');
  out.barra = [...document.querySelectorAll('.job-doc-toolbar button')].map((b) => `${b.textContent.trim()}[${b.className}]${b.getAttribute('aria-describedby') ? '→desc' : ''}`);
  return out;
}

const browser = await chromium.launch();
try {
  for (const [w, h, movil] of ANCHOS) {
    const ctx = await browser.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: movil ? 2 : 1, isMobile: movil, hasTouch: movil, serviceWorkers: 'block' });
    await ctx.addCookies([{ name: 'pf_session', value: cookie, domain: 'yaqu.app', path: '/', secure: true, httpOnly: true }]);
    const page = await ctx.newPage();
    const cuenta = { gets: 0, sustituidos: [], abortadas: [] };
    await page.route('**/*', (route) => {
      const q = route.request();
      const ruta = new URL(q.url()).pathname;
      if (q.method() === 'GET') {
        if (ruta === `/admin/albaranes/${ID}`) { cuenta.fixture = (cuenta.fixture || 0) + 1; return route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(FIXTURE) }); }
        if (ruta === `/admin/albaranes/${ID}/fotos`) return route.fulfill({ status: 200, contentType: 'application/json', body: '[]' });
        const s = Object.entries(SUSTITUTOS).find(([fin]) => ruta.endsWith(fin));
        if (s) { cuenta.sustituidos.push(s[0]); return route.fulfill({ status: 200, contentType: s[1][0], body: fs.readFileSync(path.join(RAIZ, s[1][1]), 'utf8') }); }
        cuenta.gets++; return route.continue();
      }
      cuenta.abortadas.push(`${q.method()} ${ruta}`); return route.abort();
    });
    try {
      await page.goto(`https://yaqu.app/dashboard/#albaran-detail/${ID}`, { waitUntil: 'networkidle' });
      await page.waitForTimeout(1500);
      const m = await page.evaluate(medir);
      await page.screenshot({ path: `${OUT}/albaran-${ID}-${w}-${SUFIJO}.png`, fullPage: true });
      console.log(JSON.stringify({ ancho: w, ...m, ...cuenta }));
    } catch (e) { console.log(JSON.stringify({ ancho: w, CIEGO: String(e.message).slice(0, 300) })); }
    await ctx.close();
  }
} finally { await browser.close(); }
