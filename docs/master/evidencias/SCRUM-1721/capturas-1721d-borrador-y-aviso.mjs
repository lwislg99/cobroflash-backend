// docs/master/evidencias/SCRUM-1721/capturas-1721d-borrador-y-aviso.mjs — SCRUM-1721d y 1721g · el borrador 111/115 y el aviso del gasto sin proveedor
//
// Panel de verdad con datos inventados, a 390 y 1280: ni red ni base. Lo que contesta `/admin/retenciones` lo
// calcula el borrador compilado (`dist/`). Además de fotografiar, comprueba en navegador lo que el mini-DOM de
// la suite no lleva: el aviso con la lista de proveedores ya cargada, en un gasto guardado con el suyo.
//   npm run build && node docs/master/evidencias/SCRUM-1721/capturas-1721d-borrador-y-aviso.mjs <carpeta de salida>
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import puppeteer from 'puppeteer-core';
import { servirListas, abrirNavegador, abrirVista } from '../../../../scripts/_banco-lista.mjs';
import { opcionesDeRetencionPracticada } from '../../../../dist/modules/expenses/domain/retencionPracticadaEntrada.js';
import { construirBorradorRetenciones } from '../../../../dist/modules/fiscal/retenciones/retencionesPracticadas.js';

const RAIZ = path.join(path.dirname(fileURLToPath(import.meta.url)), '../../../..');
const SALIDA = process.argv[2];
if (!SALIDA) { console.error('Falta la carpeta de salida.'); process.exit(2); }
fs.mkdirSync(SALIDA, { recursive: true });

const gasto = (tipo, base, cuota, x) => ({ id: 1, merchantId: 1, date: '2026-12-01', providerId: 5, category: 'otros', baseAmount: base, retencionPracticadaTipo: tipo, retencionPracticadaCuota: cuota, retencionPracticadaDeclarada: null, ...x });
const PROFESIONAL = gasto(15, 66666.6, 9999.99); const ALQUILER = gasto(19, 1800, 342, { category: 'alquiler', providerId: 6 });
const TARJETA = {
  datos: [PROFESIONAL, ALQUILER],
  'trimestre-sin-gastos': [],
  'modelo-vacio': [gasto(null, 100, null)],
  '115-vacio': [PROFESIONAL],
  'sin-colocar': [PROFESIONAL, ALQUILER, gasto(15, 1000, 150, { providerId: null })],
  'sin-colocar-solo': [gasto(15, 1000, 150, { providerId: null })],
  error: null,
};
const informes = (gastos) => {
  const r = gastos ? { ...construirBorradorRetenciones({ gastos, merchantId: 1, año: 2026, trimestre: 4 }), hayRetencionAnotadaEnElAño: true } : {};
  return `function (u) { u = decodeURIComponent(u); if (/admin\\/retenciones/.test(u)) return ${JSON.stringify(r)};
  if (/reports\\/pl/.test(u)) return { months: [], totals: {}, prevYear: {}, currency: 'EUR', byEmployee: [] };
  if (/reports\\/vat/.test(u)) return { rates: [], excluded: { count: 0 }, totals: {}, currency: 'EUR' };
  if (/resumen-trimestre/.test(u)) return { invoiceCount: 0, facturasSinDesglose: { count: 0 }, ivaRepercutido: {}, ivaSoportado: {} };
  if (/recibidas/.test(u)) return { filas: [], miradas: 0, avisos: [] };
  return {}; }`;
};
const PROVEEDORES = [{ id: 5, name: 'Gestoría Sol', taxId: 'B12345674' }];
const RUTAS = Object.entries(TARJETA).map(([n, g]) => ({ ruta: `/${n}`, fnVista: 'renderReportsView', datos: informes(g) }));
RUTAS.push({ ruta: '/gastos', fnVista: 'renderExpensesView', datos: `function (u) { if (/leer-ticket/.test(u)) return { propuesta: { providerId: 5, amount: 1060 }, descartados: [] }; if (/providers/.test(u)) return ${JSON.stringify(PROVEEDORES)}; if (/summary/.test(u)) return {}; if (/admin\\/expenses/.test(u)) return { items: [], total: 0 }; return []; }` });

const GUARDADO = { id: 9, concept: 'Gestoría', amount: 1060, date: '2026-12-01', category: 'otros', baseAmount: 1000, vatRate: 21, vatAmount: 210, retencionPracticadaTipo: 15, retencionPracticadaCuota: '9999.99' };
// [nombre, gasto que se abre, qué se pulsa, ¿tiene que verse el aviso?]
const MODAL = [
  ['aviso-alta', null, [['#exp-retencion', '15']], true],
  ['aviso-elige-proveedor', null, [['#exp-retencion', '15'], ['#exp-providerid', '5']], false],
  ['aviso-leer-ticket', null, [['#exp-retencion', '15'], 'LEER'], false], // la lectura pone el proveedor sola: el aviso se va
  ['aviso-edicion-sin-proveedor', GUARDADO, [], true],
  ['aviso-edicion-con-proveedor', { ...GUARDADO, providerId: 5, provider: { id: 5, name: 'Gestoría Sol' } }, [], false],
];

const espera = (ms) => new Promise((r) => setTimeout(r, ms));
let mal = 0;
const { browser } = await abrirNavegador(puppeteer);
const { srv, puerto } = await servirListas(path.join(RAIZ, 'public'), RUTAS);
try {
  for (const ancho of [390, 1280]) {
    const alto = ancho === 390 ? 844 : 900;
    for (const n of Object.keys(TARJETA)) {
      const { page, errores } = await abrirVista(browser, puerto, `/${n}`, ancho, alto);
      await espera(400);
      const m = await page.evaluate(() => {
        const t = document.querySelector('[data-rol="borrador-retenciones"]');
        if (!t || !t.offsetHeight) return null;
        t.scrollIntoView({ behavior: 'instant', block: 'center' });
        return { textos: Array.from(t.querySelectorAll('h3,h4,p,th,td')).map((e) => e.textContent), dentro: t.scrollWidth - t.clientWidth, pagina: document.documentElement.scrollWidth - innerWidth, bajos: Array.from(t.querySelectorAll('button')).filter((b) => b.offsetHeight < 44).length };
      });
      if (m) await (await page.$('[data-rol="borrador-retenciones"]')).screenshot({ path: path.join(SALIDA, `${ancho}-${n}.png`) });
      if (!m || m.dentro > 0 || m.pagina > 0 || m.bajos || errores.length) mal++;
      console.log(ancho, n, JSON.stringify(m), errores.length ? `ERROR ${errores[0]}` : '');
      await page.close();
    }
    for (const [n, g, pulsar, seVe] of MODAL) {
      const { page, errores } = await abrirVista(browser, puerto, '/gastos', ancho, alto);
      await page.evaluate((x, o) => { window.appRetencionPracticadaOpciones = o; openExpenseModal(x); }, g, opcionesDeRetencionPracticada());
      await page.waitForSelector('#exp-providerid option[value="5"]');
      for (const paso of pulsar) {
        if (paso !== 'LEER') { await page.select(...paso); continue; }
        if (!(await page.evaluate(() => document.getElementById('exp-retencion-sin-proveedor').offsetHeight > 0))) { mal++; console.log(ancho, n, 'CIEGO: antes de leer no estaba el aviso'); }
        await (await page.$('#exp-receipt')).uploadFile(path.join(SALIDA, `${ancho}-datos.png`));
        // El botón nace oculto sin IA servida; el clic y lo que hace después son los de verdad.
        await page.evaluate(() => document.getElementById('exp-leer-ticket').click());
        await page.waitForSelector('#exp-nif-ayuda[hidden]', { timeout: 10000 }).catch(() => { mal++; console.log(ancho, n, 'la lectura no puso el proveedor'); });
      }
      await espera(300);
      const m = await page.evaluate(() => {
        const p = document.getElementById('exp-retencion-sin-proveedor'); const cuerpo = document.querySelector('#exp-modal .modal-body');
        document.getElementById('exp-retencion-caja').scrollIntoView({ behavior: 'instant', block: 'center' });
        return { aviso: p.offsetHeight > 0 ? p.textContent : null, proveedor: document.getElementById('exp-providerid').value, cuerpo: cuerpo.scrollWidth - cuerpo.clientWidth, pagina: document.documentElement.scrollWidth - innerWidth };
      });
      await page.screenshot({ path: path.join(SALIDA, `${ancho}-${n}.png`) });
      if (!!m.aviso !== seVe || m.cuerpo > 0 || m.pagina > 0 || errores.length) mal++;
      console.log(ancho, n, JSON.stringify(m), errores.length ? `ERROR ${errores[0]}` : '');
      await page.close();
    }
  }
} finally { await browser.close(); srv.close(); }
console.log(`fotos en ${SALIDA} · problemas: ${mal}`);
process.exit(mal ? 1 : 0);
