// docs/master/evidencias/SCRUM-1832/capturas-1832-fecha-de-cobro.mjs — SCRUM-1832 (S2)
//
// LA FECHA DE COBRO EN LAS FICHAS DEL TRABAJO Y DEL PRESUPUESTO, ANTES (merge-base) Y DESPUÉS, a 390 y 1280.
// Uso: `node docs/master/evidencias/SCRUM-1832/capturas-1832-fecha-de-cobro.mjs`  →  `docs/master/evidencias/SCRUM-1832/`
//
// Además de la foto, MIDE en el navegador: alto del campo (≥44), si cabe, si hay desborde, y PULSA los
// campos con el ratón para ver si la pantalla se va a otra vista. Lo que decide el cuerpo del PUT lo
// prueba `tests/scrum1832-fecha-de-cobro-trabajo-y-presupuesto.test.mjs`.
// Sale con 1 si DESPUÉS tiene un defecto, y con 2 si no supo mirar.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import puppeteer from 'puppeteer-core';
import { servirListas, abrirNavegador, abrirVista, arbolDePartida } from '../../../../scripts/_banco-lista.mjs';

const RAIZ = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', '..', '..', '..');
const DESTINO = path.join(RAIZ, 'docs', 'master', 'evidencias', 'SCRUM-1832');
const F = '2026-11-21T10:00:00.000Z';
const METODOS = [
  { valor: 'bizum_manual', rotulo: 'Bizum' }, { valor: 'card', rotulo: 'Tarjeta' },
  { valor: 'transfer', rotulo: 'Transferencia' }, { valor: 'cash', rotulo: 'Efectivo' },
];
const FACTURA = {
  id: 91, number: 'F-2026-0091', status: 'pending', type: 'F1', total: 9999.99, currency: 'EUR', createdAt: F,
  paidAt: null, chargeId: null, payToken: null, stageLabel: null, rectifiesId: null, envioDocumento: null,
};
const trabajo = (extra) => ({
  id: 1832, status: 'en_curso', createdAt: F, titulo: 'Reforma de baño',
  customer: { id: 3, name: 'Comunidad Los Olivos', phone: null, mobile: null },
  asignados: [], operario: null, gastos: [], notes: '', albaranes: [], partes: [], quote: null, direccion: null,
  totalAceptado: 9999.99, totalCobrado: 0, estadoCobro: 'Pendiente', tipoOperacion: 'OPERACIONES_SUELTAS',
  invoices: [{ ...FACTURA, ...extra }],
});
const PRESUPUESTO = {
  id: 1, number: 1, quoteNumber: 1, revision: 0, numeroConRevision: 'P1', revisiones: [], vigenteId: 1,
  status: 'accepted', total: '9999.99', currency: 'EUR', payToken: 'tok1',
  lines: [{ concept: 'Punto de luz', qty: 1, price: 8264.45, tax: 0.21 }], createdAt: F, updatedAt: F,
  customer: { id: 3, name: 'Comunidad Los Olivos', phone: null, email: null, notes: null },
  merchant: { id: 7, name: 'Fontanería Soler', legalName: null, taxId: null, address: null, whatsappPhone: null, defaultCurrency: 'EUR', logoUrl: null },
  charge: null, invoices: [FACTURA],
  decision: { acceptedAt: F, rejectedAt: null, decisionChannel: 'backoffice', decisionComment: null, rejectionReason: null, paymentTerms: 'FULL_UPFRONT', evidence: null },
  billingPlan: [], nextStage: null, hasCustomPlan: false, asignados: [], waDelivery: null, tags: null,
  internalNotes: null, signatureUrl: null, firmaConTrazo: false,
  albaranOrigen: { elegible: false, jobId: null, motivo: 'sin_trabajo' },
};
// Se evalúa en la página ANTES de pintar: deja servidas las opciones del selector, como `app.js`.
const datos = (cuerpo) => `(function () {
  window.appMetodosDeclarables = ${JSON.stringify(METODOS)};
  return function (ruta, opciones) { ${cuerpo} };
})()`;
const deTrabajo = (extra) => datos(`if (/\\/admin\\/(team|merchant)|gastos|partes/.test(ruta)) return [];
  return ${JSON.stringify(trabajo(extra))};`);
const RUTAS = [
  { ruta: '/trabajo', fnVista: 'renderJobDetailView', modoEmision: 'fiscal', args: '[1832]', datos: deTrabajo({}) },
  { ruta: '/trabajo-10', fnVista: 'renderJobDetailView', modoEmision: 'fiscal', args: '[1832]',
    datos: deTrabajo({ conIvaAlDiez: true, metodosConAvisoIvaAlDiez: ['cash'] }) },
  { ruta: '/presupuesto', fnVista: 'renderQuoteDetailView', modoEmision: 'fiscal', args: '[1]',
    datos: datos(`return /\\/admin\\/quotes\\/1$/.test(ruta) ? ${JSON.stringify(PRESUPUESTO)} : [];`) },
];
const QUIETO = "document.getAnimations().every((a) => a.playState !== 'running')";

fs.mkdirSync(DESTINO, { recursive: true });
const antes = arbolDePartida(RAIZ, 'antes-1832');
if (!antes.publico) { console.error('🔴 NO SUPE MIRAR: no resuelvo el merge-base de la rama'); process.exit(2); }
const { browser } = await abrirNavegador(puppeteer);
const filas = [];
try {
  for (const [etiqueta, publico] of [['antes', antes.publico], ['despues', path.join(RAIZ, 'public')]]) {
    const { srv, puerto } = await servirListas(publico, RUTAS);
    try {
      for (const [ancho, alto] of [[390, 844], [1280, 900]]) {
        for (const { ruta } of RUTAS) {
          const { page, errores } = await abrirVista(browser, puerto, ruta, ancho, alto);
          await page.evaluate(() => {
            const p = [...document.querySelectorAll('#view-container button, #view-container [role="tab"]')].find((b) => b.textContent.trim() === 'Facturas');
            if (p) p.click();
            window.__idas = [];
            window.renderAppView = (vista) => { window.__idas.push(vista); };
          });
          await page.waitForFunction(QUIETO, { timeout: 20000 });
          const m = await page.evaluate(() => {
            const b = [...document.querySelectorAll('#view-container button')].find((x) => /^Marcar como pagada$/i.test(x.textContent.trim()) && x.getBoundingClientRect().width > 0);
            if (!b) return { corte: 'no veo el botón de marcar pagada' };
            b.scrollIntoView({ block: 'center', behavior: 'instant' });
            const c = document.querySelector('#fecha-cobro-inv-91');
            const r = c && c.getBoundingClientRect();
            return {
              campo: !!r && r.width > 0, caja: r && [r.left, r.top, r.width, r.height].map(Math.round),
              cabe: !!r && r.left >= 0 && r.right <= window.innerWidth,
              desborde: document.documentElement.scrollWidth > window.innerWidth,
            };
          });
          const fichero = `${ruta.slice(1)}-${etiqueta}-${ancho}.png`;
          await page.screenshot({ path: path.join(DESTINO, fichero) });
          // Ratón de verdad, DESPUÉS de la foto: el clic sube por el árbol como en la pantalla.
          for (const id of ['#metodo-cobro-inv-91', '#fecha-cobro-inv-91']) {
            const el = await page.$(id);
            if (!el) continue;
            const c = await el.boundingBox();
            await page.mouse.click(c.x + 12, c.y + c.height / 2);
            await page.keyboard.press('Escape');
          }
          m.idas = await page.evaluate(() => window.__idas);
          filas.push({ fichero, etiqueta, errores: errores.length, ...m });
          await page.close();
        }
      }
    } finally { srv.close(); }
  }
} finally {
  await browser.close();
  antes.limpiar();
}
for (const f of filas) console.log(JSON.stringify(f));
const despues = filas.filter((f) => f.etiqueta === 'despues');
const ciegas = filas.filter((f) => f.corte);
const malas = despues.filter((f) => !f.corte && (!f.campo || !f.cabe || f.desborde || f.errores || f.caja[3] < 44 || f.idas.length));
console.log(`capturas: ${filas.length} de ${RUTAS.length * 4} · sin llegar: ${ciegas.length} · después con defecto: ${malas.length}`);
process.exitCode = malas.length ? 1 : (ciegas.length || filas.length !== RUTAS.length * 4 ? 2 : 0);
