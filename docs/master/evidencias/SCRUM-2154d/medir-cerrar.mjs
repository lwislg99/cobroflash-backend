// docs/master/evidencias/SCRUM-2154d/medir-cerrar.mjs — SCRUM-2154d
//
// Mide EN LOCAL el «×» de la hoja «Marcar como cobrada» de la ficha de factura: la CAJA (lo que se
// dibuja) y el área que recibe el TOQUE (árbitro de la casa, en vertical, y un barrido en horizontal
// con el mismo criterio). La hoja la monta el código del producto en el banco. Sin red ni sesión.
//
//   node docs/master/evidencias/SCRUM-2154d/medir-cerrar.mjs
import fs from 'node:fs';
import path from 'node:path';
import http from 'node:http';
import { fileURLToPath } from 'node:url';
import puppeteer from 'puppeteer-core';
import { lanzarNavegador } from '../../../../scripts/_navegador.mjs';
import { FUENTE_MEDIDOR, INTERACTIVOS } from '../../../../scripts/_medidor-de-toque.mjs';
import { serializar } from '../../../../scripts/_pagina-panel.mjs';
import { enlacesDelPanel, TIPOS_DE_FUENTE, esperarFuentes } from '../../../../scripts/_hojas-del-panel.mjs';
import { cargarDashboard, pintarVista, todos } from '../../../../tests/_banco-vistas.mjs';

const RAIZ = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..', '..', '..');
const PUBLIC = path.join(RAIZ, 'public');
const FACTURA = {
  id: 7, number: 'F260001', status: 'pending', type: 'F1', total: 1350.9, currency: 'EUR', createdAt: '2026-12-10T10:00:00.000Z',
  customer: { id: 1, name: 'Cliente de Prueba' }, lines: [{ concept: 'Obra', qty: 1, price: 1116.45, tax: 0.21 }], rectifiedBy: [],
};

const banco = cargarDashboard(RAIZ);
banco.ctx.appModoEmision = 'fiscal';
banco.ctx.appMetodosDeclarables = [{ valor: 'bizum_manual', rotulo: 'Bizum' }, { valor: 'cash', rotulo: 'efectivo' }];
banco.ctx.fetch = async (u) => ({ ok: true, json: async () => (/\/admin\/invoices\/7$/.test(String(u)) ? FACTURA : []) });
banco.ctx.apiRequest = async () => [];
const r = await pintarVista(banco, 'renderInvoiceDetailView', 7);
if (r.error) throw r.error;
const boton = todos(r.contenedor).find((n) => n.tagName === 'BUTTON' && n.textContent.trim() === 'Marcar como cobrada');
await boton.disparar('click');
const hoja = todos(banco.ctx.document.body).find((n) => n._id === 'hoja-cobro');
if (!hoja) { console.log('CIEGO: la hoja no se abre'); process.exit(2); }
const html = '<!doctype html><html lang="es"><head><meta charset="utf-8">' + enlacesDelPanel(PUBLIC) + '</head><body>' + serializar(hoja) + '</body></html>';

const TIPOS = { '.css': 'text/css; charset=utf-8', ...TIPOS_DE_FUENTE };
const srv = http.createServer((rq, res) => {
  const u = rq.url.split('?')[0];
  if (u === '/__hoja') { res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' }); return res.end(html); }
  const d = path.join(PUBLIC, u);
  if (!d.startsWith(PUBLIC) || !fs.existsSync(d) || fs.statSync(d).isDirectory()) { res.writeHead(404); return res.end(); }
  res.writeHead(200, { 'Content-Type': TIPOS[path.extname(d)] || 'application/octet-stream' });
  return res.end(fs.readFileSync(d));
});
const puerto = await new Promise((ok) => srv.listen(0, '127.0.0.1', () => ok(srv.address().port)));
const nav = await lanzarNavegador(puppeteer, {});
try {
  for (const ancho of [360, 390, 1280]) {
    const page = await nav.newPage();
    await page.setViewport({ width: ancho, height: 900 });
    await page.goto(`http://127.0.0.1:${puerto}/__hoja`, { waitUntil: 'load' });
    await esperarFuentes(page);
    await page.evaluate(() => Promise.all(document.getAnimations().map((a) => a.finished.catch(() => null))).then(() => true));
    await page.evaluate(FUENTE_MEDIDOR);
    const fila = await page.evaluate(async (sel) => {
      const medir = async () => {
        const el = document.querySelector('#hoja-cobro .modal-close');
        const m = await window.__areaDeToque(el, sel, {});
        const c = el.getBoundingClientRect();
        const cy = c.top + c.height / 2;
        const toca = (x) => { const p = document.elementsFromPoint(x, cy)[0]; return !!p && p.closest(sel) === el; };
        let a = c.left + c.width / 2; let b = a;
        while (toca(a - 0.25)) a -= 0.25;
        while (toca(b + 0.25)) b += 0.25;
        return { caja: `${c.width}×${c.height}`, toqueAlto: m.tocable, error: m.error || null, toqueAncho: b - a };
      };
      const hoy = await medir();
      // CONTROL: sin el `::before` de SCRUM-962d el toque tiene que caer a la caja; si no, no mido nada.
      const st = document.createElement('style');
      st.textContent = '.modal-header > .modal-close::before { content: none !important; }';
      document.head.appendChild(st);
      return { cuantos: document.querySelectorAll('#hoja-cobro .modal-close').length, hoy, controlSinArea: await medir() };
    }, INTERACTIVOS);
    console.log(ancho, JSON.stringify(fila));
    await page.close();
  }
} finally { await nav.close(); srv.close(); }
