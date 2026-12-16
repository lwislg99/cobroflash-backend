#!/usr/bin/env node
// SCRUM-2030 paso 3 (S2, 16-dic-2026) · ¿Por qué la fila del cliente #5 midió 119 px en la medida de S2
// (c.23681) y 113 px en la de J2 (c.23698)? Sonda de UNA vez, no es un guard.
//
// Hipótesis: el 119 se midió con la regla `… td.cell-actions > div > .btn-sm { min-height: 44px }`,
// que estaba en el primer commit de S2 (b05cb3aad) y se quitó en aff6505a8 (los .btn-sm de la fila son
// 36 en escritorio, SCRUM-1845 c.22728). Con 44, la celda más alta de la fila sería la de acciones
// (dos filas de botones); con 36 manda otra celda.
//
// Qué hace: el mismo panel y los mismos cinco clientes que scripts/guard-clientes-1366.mjs, a 1366×860,
// con nota y sin nota, en DOS variantes de CSS: «main» (tal cual) y «botones-44» (inyecta la regla
// quitada). Por cada fila #5 da el alto de la fila, el de CADA celda (contenido + relleno) y qué celda
// manda. Testigo de ejecución: la regla inyectada se comprueba leyendo el alto real de un botón.
// Uso: node docs/master/evidencias/SCRUM-2030/sonda-alto-119-113.mjs   (desde la raíz del árbol)
import fs from 'node:fs';
import path from 'node:path';
import http from 'node:http';
import { fileURLToPath } from 'node:url';
import puppeteer from 'puppeteer-core';
import { lanzarNavegador } from '../../../../scripts/_navegador.mjs';
import { levantarServidor } from '../../../../scripts/_servidor.mjs';
import { TIPOS_DE_FUENTE, esperarFuentes } from '../../../../scripts/_hojas-del-panel.mjs';
import { clientesDeEjemplo } from '../../../../scripts/guard-clientes-1366.mjs';

const RAIZ = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', '..', '..', '..');
const ME = { id: 1, email: 'demo@yaqu.app', name: 'QA 2030', plan: 'pro', role: 'admin', onboardingCompleted: true, subscriptionStatus: 'active', voiceEnabled: false };
const REGLA_44 = '@media (min-width: 641px) { .table:has(th[data-columna]) td.cell-actions > div > .btn-sm { min-height: 44px; } }';
let conNotas = true;

const srv = http.createServer((req, res) => {
  const u = req.url.split('?')[0];
  const json = (o) => { res.writeHead(200, { 'content-type': 'application/json' }); res.end(JSON.stringify(o)); };
  if (u === '/admin/me') return json(ME);
  if (u === '/admin/merchant') return json({ id: 1, name: 'QA 2030', defaultCurrency: 'EUR' });
  if (u === '/admin/customers') return json(clientesDeEjemplo(conNotas));
  if (u.startsWith('/admin/customers')) return json([]);
  if (u.startsWith('/admin/')) return json({ items: [], rows: [], data: [] });
  const f = path.join(RAIZ, 'public', u.replace(/^\//, ''));
  if (fs.existsSync(f) && fs.statSync(f).isFile()) {
    const ext = path.extname(f);
    const tipo = TIPOS_DE_FUENTE[ext] || (ext === '.css' ? 'text/css' : ext === '.js' ? 'application/javascript' : 'text/html');
    res.writeHead(200, { 'content-type': tipo }); return res.end(fs.readFileSync(f));
  }
  res.writeHead(404); res.end('no');
});
const puerto = await levantarServidor(srv, 0);

const MEDIR = new Function(`
  const fila = [...document.querySelectorAll('.table-scroll tbody tr')].find((tr) => [...tr.cells].some((td) => td.textContent.trim() === '#5'));
  if (!fila) return null;
  const cab = [...document.querySelectorAll('.table-scroll thead th')].map((th) => th.textContent.trim() || '·');
  const celdas = [...fila.cells].map((td, i) => {
    const cs = getComputedStyle(td);
    const relleno = parseFloat(cs.paddingTop) + parseFloat(cs.paddingBottom);
    const bordes = parseFloat(cs.borderTopWidth) + parseFloat(cs.borderBottomWidth);
    // Alto que pide el contenido: el de sus hijos (o el texto) + relleno + bordes.
    const rango = document.createRange(); rango.selectNodeContents(td);
    const contenido = rango.getBoundingClientRect().height;
    return { columna: cab[i] || ('#' + i), contenido: Math.round(contenido), pide: Math.round(contenido + relleno + bordes), relleno, bordes,
      ancho: Math.round(td.getBoundingClientRect().width), texto: td.innerText.replace(/\\s+/g, ' ').trim().slice(0, 60),
      lineas: [...td.querySelectorAll('*')].concat([td]).reduce((n, el) => Math.max(n, el.getClientRects().length), 0) };
  });
  const botones = [...fila.querySelectorAll('td.cell-actions .btn-sm')].map((b) => Math.round(b.getBoundingClientRect().height));
  return { alto: Math.round(fila.getBoundingClientRect().height), celdas, botones };
`);

const navegador = await lanzarNavegador(puppeteer, { headless: 'new', args: ['--disable-dev-shm-usage'] });
const salida = [];
let testigo = 0;
try {
  for (const variante of ['main', 'botones-44']) {
    for (const nota of [true, false]) {
      conNotas = nota;
      const pag = await navegador.newPage();
      await pag.setBypassServiceWorker(true);
      await pag.setViewport({ width: 1366, height: 860 });
      await pag.goto(`http://127.0.0.1:${puerto}/dashboard/index.html#customers`, { waitUntil: 'networkidle0' });
      await pag.waitForSelector('.table-scroll td.cell-actions', { timeout: 10000 });
      await esperarFuentes(pag);
      if (variante === 'botones-44') await pag.addStyleTag({ content: REGLA_44 });
      const m = await pag.evaluate(MEDIR);
      await pag.close();
      if (!m) { salida.push(`${variante} · ${nota ? 'con nota' : 'sin nota'} · SIN FILA #5`); continue; }
      testigo++;
      const manda = m.celdas.reduce((a, c) => (c.pide > a.pide ? c : a));
      salida.push(`${variante.padEnd(10)} · ${(nota ? 'con nota' : 'sin nota').padEnd(8)} · fila #5 ${m.alto} px · botones ${m.botones.join('/')} px · manda «${manda.columna}» (pide ${manda.pide})`);
      salida.push(`             celdas (contenido → con relleno y bordes): ${m.celdas.map((c) => `${c.columna} ${c.contenido}→${c.pide}`).join(' | ')}`);
      if (variante === 'main' && nota) {
        for (const c of m.celdas.filter((x) => ['Nombre', 'Teléfono', 'Email'].includes(x.columna))) {
          salida.push(`             «${c.columna}»: ancho ${c.ancho} px · texto «${c.texto}»`);
        }
      }
    }
  }
} finally { await navegador.close(); srv.close(); }

console.log('SCRUM-2030 · sonda del alto de la fila #5 (119 frente a 113) · 1366×860 · población: 2 variantes × 2 (con/sin nota) = 4 medidas');
for (const l of salida) console.log(l);
console.log(`testigo: ${testigo} de 4 medidas con fila #5`);
process.exit(testigo === 4 ? 0 : 2);
