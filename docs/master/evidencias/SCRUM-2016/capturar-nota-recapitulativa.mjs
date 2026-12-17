// Captura y mide, a 390 y 1280 px, la fila de una recapitulativa con su nota. Solo lee el árbol que se le pasa.
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { createRequire } from 'node:module';

const raiz = path.resolve(process.argv[2]);
const salida = path.resolve(process.argv[3]);
const de = (r) => import(pathToFileURL(path.join(raiz, r)).href);
const puppeteer = createRequire(path.join(raiz, 'package.json'))('puppeteer-core');
const { lanzarNavegador } = await de('scripts/_navegador.mjs');
const { levantarBanco, pintarDetalle, JOB_A_MEDIAS } = await de('scripts/_detalle-917.mjs');

// El trabajo B de la medida: aceptado 200, su parte de la recapitulativa 148,50 de 374,06, y una factura entera suya.
Object.assign(JOB_A_MEDIAS, {
  totalAceptado: 200, totalCobrado: 148.5, importeReferencia: 200,
  invoices: [
    { id: 901, number: 'F260021', status: 'paid', type: 'F1', total: 374.06, parteDelTrabajo: 148.5, currency: 'EUR', createdAt: '2026-12-10T10:00:00Z', rectifiesId: null },
    { id: 902, number: 'F260022', status: 'pending', type: 'F1', total: 48.4, parteDelTrabajo: 48.4, currency: 'EUR', createdAt: '2026-12-11T10:00:00Z', rectifiesId: null },
  ],
});

const banco = await levantarBanco();
const nav = await lanzarNavegador(puppeteer.default ?? puppeteer, { headless: 'new' });
let codigo = 0;
for (const ancho of [390, 1280]) {
  const page = await nav.newPage();
  const errores = [];
  page.on('pageerror', (e) => errores.push(e.message));
  await page.setViewport({ width: ancho, height: ancho === 390 ? 844 : 900, deviceScaleFactor: 2 });
  await page.goto(banco.base, { waitUntil: 'networkidle0' });
  const t = await pintarDetalle(page, JOB_A_MEDIAS.id);
  const claves = await page.evaluate(() => [...document.querySelectorAll('#view [role="tab"]')].map((b) => b.id + '=' + b.textContent.trim()));
  const abierta = claves.find((k) => /factura/i.test(k));
  if (abierta) {
    // El banco sirve un comercio vacio y salta el asistente de alta encima de todo: no es lo que se mide.
    await page.evaluate(() => document.getElementById('onboarding-backdrop')?.remove());
    const sel = '#' + abierta.split('=')[0];
    await page.$eval(sel, (b) => b.scrollIntoView({ block: 'center', behavior: 'instant' }));
    const diana = await page.$eval(sel, (b) => {
      const r = b.getBoundingClientRect(); const e = document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2);
      return { y: Math.round(r.y), altoVentana: innerHeight, alcanzable: e === b, scrollBody: getComputedStyle(document.documentElement).scrollBehavior, overflow: getComputedStyle(document.body).overflow, altoDoc: document.documentElement.scrollHeight };
    });
    await page.click(sel);
    console.log(JSON.stringify({ ancho, diana, elegida: await page.$eval(sel, (b) => b.getAttribute('aria-selected')) }));
  }
  await new Promise((r) => setTimeout(r, 300));
  const m = await page.evaluate(() => {
    const norm = (s) => String(s).replace(/\s+/g, ' ').trim();
    for (const d of document.querySelectorAll('#view details')) d.open = true;
    const filas = [...document.querySelectorAll('#view .job-doc-row')].filter((f) => /F26002/.test(f.textContent));
    return {
      scrollHorizontal: document.documentElement.scrollWidth - document.documentElement.clientWidth,
      franja: norm(document.querySelector('.detail-dinero')?.innerText ?? '(sin franja)'),
      filas: filas.map((f) => {
        const metas = [...f.querySelectorAll('.job-doc-row__meta')];
        const nota = metas.find((e) => /Junta varios trabajos/.test(e.textContent));
        const r = nota?.getBoundingClientRect(); const rf = f.getBoundingClientRect();
        const cs = nota && getComputedStyle(nota);
        return {
          texto: norm(f.innerText), anchoFila: Math.round(rf.width), visible: f.getClientRects().length > 0,
          nota: nota ? { texto: norm(nota.textContent), x: Math.round(r.x), ancho: Math.round(r.width), alto: Math.round(r.height), dentro: r.right <= rf.right + 0.5, cortada: nota.scrollWidth > nota.clientWidth, letra: cs.fontSize, color: cs.color } : null,
        };
      }),
    };
  });
  console.log(JSON.stringify({ ancho, claves, abierta, pintado: t, errores, ...m }, null, 1));
  if (!t.ok || m.filas.length !== 2 || !m.filas[0]?.visible || !(m.filas[0].nota?.ancho > 0)) codigo = 2;
  const fila = await page.evaluateHandle(() => [...document.querySelectorAll('#view .job-doc-row')].find((f) => /Junta varios trabajos/.test(f.textContent)) ?? null);
  const el = fila.asElement();
  if (el) {
    await el.evaluate((e) => e.scrollIntoView({ block: 'center' }));
    await page.screenshot({ path: path.join(salida, `scrum2016c-fila-recapitulativa-${ancho}.png`) });
  } else { console.log(`SIN FILA CON NOTA a ${ancho}`); codigo = 2; }
}
await nav.close(); await banco.cerrar();
process.exit(codigo);
