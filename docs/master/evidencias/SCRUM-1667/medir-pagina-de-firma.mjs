// SCRUM-1666 + 1667 + 1668 · mide en navegador la página pública de firma del parte.
//
//   npm run build && node docs/master/evidencias/SCRUM-1667/medir-pagina-de-firma.mjs [carpeta-de-capturas]
//
// Sirve en loopback el HTML que devuelve la RUTA REAL de `dist` (base doblada por
// `tests/_banco-firma-del-parte.mjs`), con su CSS, su guion y la Inter de `public/`. Sin red ni base.
// Importes INVENTADOS, y uno de cinco cifras a propósito. Sale 1 si algo no cumple.
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import puppeteer from 'puppeteer-core';
import { lanzarNavegador } from '../../../../scripts/_navegador.mjs';
import { bancoDelParte } from '../../../../tests/_banco-firma-del-parte.mjs';
import { ALBARAN_FIRMA_CSS } from '../../../../dist/modules/jobs/app/routes/albaranFirmaEstilo.js';

const RAIZ = path.resolve(import.meta.dirname, '../../../..');
const OUT = process.argv[2];
const LINEAS = [
  { concepto: 'Codo multicapa 20 mm a presión', cantidad: 4, unidad: 'ud', precioUnitario: 3.2, tipoIva: 21 },
  { concepto: 'Mano de obra', cantidad: 2.5, unidad: 'horas', precioUnitario: 38, tipoIva: 21 },
  { concepto: 'Tubo multicapa', cantidad: 12, unidad: 'metros', precioUnitario: 2.45, tipoIva: 21 },
  { concepto: 'Caldera de condensación con instalación completa', cantidad: 1, unidad: 'unidad', precioUnitario: 12345.67, tipoIva: 21 },
];
const banco = bancoDelParte();
const paginas = {};
for (const modo of ['VALORADO', 'SIN_VALORAR']) {
  Object.assign(banco.fila, { lineas: LINEAS, modoValoracion: modo });
  paginas[modo] = (await banco.pagina()).cuerpo;
}
const srv = http.createServer((req, res) => {
  const u = req.url.split('?')[0];
  if (paginas[u.slice(1)]) { res.setHeader('Content-Type', 'text/html; charset=utf-8'); return res.end(paginas[u.slice(1)]); }
  if (u.endsWith('/firma.css')) { res.setHeader('Content-Type', 'text/css'); return res.end(ALBARAN_FIRMA_CSS); }
  const f = path.join(RAIZ, 'public', u);
  if (u.startsWith('/fonts/') && fs.existsSync(f)) { if (u.endsWith('.css')) res.setHeader('Content-Type', 'text/css'); return res.end(fs.readFileSync(f)); }
  res.statusCode = 404; res.end();
}).listen(0, '127.0.0.1');
await new Promise((r) => srv.once('listening', r));

const nav = await lanzarNavegador(puppeteer, { headless: 'new', args: ['--disable-dev-shm-usage'] });
let mal = 0;
try {
  for (const modo of Object.keys(paginas)) for (const ancho of [320, 360, 390, 1280]) {
    const p = await nav.newPage();
    await p.setViewport({ width: ancho, height: 900 });
    await p.goto(`http://127.0.0.1:${srv.address().port}/${modo}`, { waitUntil: 'load' });
    const m = await p.evaluate(async () => {
      await document.fonts.ready;
      const lum = (c) => { const v = c.match(/\d+/g).slice(0, 3).map((x) => x / 255).map((x) => (x <= 0.03928 ? x / 12.92 : ((x + 0.055) / 1.055) ** 2.4)); return 0.2126 * v[0] + 0.7152 * v[1] + 0.0722 * v[2]; };
      const caja = document.querySelector('.card'); const cs = getComputedStyle(caja);
      const borde = caja.getBoundingClientRect().right - parseFloat(cs.paddingRight) - 1;
      const celdas = [...document.querySelectorAll('.lines-table th,.lines-table td')];
      // El texto, no solo la caja: con `minmax(0,…)` una celda cabe y su texto puede asomar.
      const texto = (e) => { const r = document.createRange(); r.selectNodeContents(e); return r.getBoundingClientRect(); };
      const [a, b] = [getComputedStyle(document.getElementById('sig-placeholder')).color, getComputedStyle(document.getElementById('sig-wrapper')).backgroundColor].map(lum).sort((x, y) => y - x);
      return {
        celdas: celdas.length,
        fuera: celdas.filter((e) => e.getBoundingClientRect().right > borde + 1 || texto(e).right > borde + 1).length,
        pisan: celdas.filter((e) => e.textContent && texto(e).left < e.getBoundingClientRect().left - 1).map((e) => e.textContent),
        filaPx: [...document.querySelectorAll('.lines-table tr')].map((e) => Math.round(e.getBoundingClientRect().height)),
        contraste: Number(((a + 0.05) / (b + 0.05)).toFixed(2)),
        borrar: Math.round(document.getElementById('sig-clear').getBoundingClientRect().height),
        scrollX: document.documentElement.scrollWidth > innerWidth,
        inter: document.fonts.check('14px Inter') && [...document.fonts].some((f) => f.status === 'loaded'),
      };
    });
    const ok = m.celdas > 0 && m.fuera === 0 && m.pisan.length === 0 && m.contraste >= 4.5 && m.borrar >= 44 && !m.scrollX;
    if (!ok) mal += 1;
    console.log(ok ? '✔' : '✗', modo, ancho, JSON.stringify(m));
    if (OUT) await p.screenshot({ path: path.join(OUT, `${modo}-${ancho}.png`), fullPage: true });
    await p.close();
  }
} finally { await nav.close(); srv.close(); }
console.log(`POBLACION=8 casos · mal=${mal} · EXIT=${mal ? 1 : 0}`);
process.exit(mal ? 1 : 0);
