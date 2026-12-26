// SCRUM-2197 · «Para hoy» del Inicio, PULSADO en un navegador de verdad a 390 y a 1280 px.
//
// Uso (desde la raíz): node docs/master/evidencias/SCRUM-2197/banco-para-hoy.mjs
// Datos de muestra, sin base ni red. Mide: alto del botón y del filtro (≥ 44), que se llega con el
// tabulador y se abre con Intro, que el número del Inicio es el de filas, que el filtro se quita y que la
// página no desborda. Deja las capturas en `docs/capturas/scrum-2197/`. Sale 1 si algo no cuadra.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import puppeteer from 'puppeteer-core';
import { servirListas, abrirNavegador, abrirVista } from '../../../../scripts/_banco-lista.mjs';
import { reglasDeDatos } from '../../../../scripts/_trabajos-de-muestra.mjs';
import { TRABAJOS, trabajo, ahora } from '../../../../scripts/_trabajos-917.mjs';

const RAIZ = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../../..');
const DESTINO = path.join(RAIZ, 'docs/capturas/scrum-2197');
fs.mkdirSync(DESTINO, { recursive: true });
const hoy = (h) => new Date(ahora.getFullYear(), ahora.getMonth(), ahora.getDate(), h).toISOString();
const JOBS = [...TRABAJOS,
  trabajo(20, 'Panadería La Espiga', { status: 'en_curso', fecha: hoy(9), ref: 240, titulo: 'Horno que salta el diferencial' }),
  trabajo(21, 'Colegio Santa María', { status: 'agendado', fecha: hoy(12), ref: 610, titulo: 'Luces del gimnasio' })];
const METRICAS = { pendingCount: 0, pendingAmount: 0, quotesAwaiting: 0, pendingRequests: 0, weekly: {}, sparkline: [], recentActivity: [], topCustomers: [], topServices: [] };
const datos = `(function (ruta, o) {
  if (/metrics\\/(home|inicio)/.test(ruta)) return ${JSON.stringify(METRICAS)};
  if (/metrics\\//.test(ruta)) return { hasTeam: false, members: [], inactive: [] };
  if (/archivados=1/.test(ruta)) return [];
  return ${reglasDeDatos(JOBS)}(ruta, o);
})`;
const { srv, puerto } = await servirListas(path.join(RAIZ, 'public'), [{ ruta: '/inicio', fnVista: 'renderHomeView', datos, modoEmision: 'fiscal' }]);
const { browser, quien } = await abrirNavegador(puppeteer);
let mal = 0;
let n = 0;
const di = (ok, que) => { n += 1; if (!ok) mal += 1; console.log(`${ok ? 'OK ' : 'MAL'} ${que}`); };
const espera = (ms) => new Promise((r) => setTimeout(r, ms));
console.log(`navegador ${quien} · ${JOBS.length} trabajos, 3 para hoy`);
for (const [ancho, alto] of [[390, 844], [1280, 900]]) {
  for (const rol of ['admin', 'tecnico']) {
    const { page } = await abrirVista(browser, puerto, '/inicio', ancho, alto);
    const errores = [];
    page.on('pageerror', (e) => errores.push(e.message));
    await page.evaluate(async (r) => {
      window.appUserRole = r;
      window.renderAppView = (v) => { window.__ultima = v; if (v === 'jobs') renderJobsView(document.getElementById('view-container')); };
      await renderHomeView(document.getElementById('view-container'));
    }, rol);
    await espera(500);
    const B = '#home-hoy button.jobs-cifra-pulsable';
    const q = `${ancho} ${rol}`;
    const m = await page.evaluate((s) => { const b = document.querySelector(s); const r = b && b.getBoundingClientRect(); return b && { alto: r.height, ancho: r.width, numero: parseInt(b.querySelector('.jobs-cifra-valor').textContent, 10), desborda: document.scrollingElement.scrollWidth > innerWidth }; }, B);
    if (!m) { di(false, `${q} · no hay botón «Para hoy»`); await page.close(); continue; }
    di(m.alto >= 44, `${q} · el botón mide ${Math.round(m.ancho)}×${Math.round(m.alto)}`);
    di(!m.desborda, `${q} · Inicio no desborda`);
    await page.screenshot({ path: path.join(DESTINO, `${ancho}-${rol}-1-inicio.png`) });
    let toques = 0;
    let llega = false;
    while (toques < 30 && !llega) { await page.keyboard.press('Tab'); toques += 1; llega = await page.evaluate((s) => document.activeElement === document.querySelector(s), B); }
    di(llega, `${q} · se llega con el tabulador (${toques})`);
    if (llega) {
      const anillo = await page.evaluate((s) => getComputedStyle(document.querySelector(s)).boxShadow, B);
      di(anillo !== 'none', `${q} · el foco se ve`);
      await page.screenshot({ path: path.join(DESTINO, `${ancho}-${rol}-2-foco.png`) });
      await page.keyboard.press('Enter');
    }
    await espera(500);
    const t = () => page.evaluate(() => { const f = document.querySelector('.jobs-filtro-hoy'); const r = f && f.getBoundingClientRect(); return { filas: document.querySelectorAll('tr.jobs-fila').length, filtro: r && { alto: r.height, a: f.textContent }, desborda: document.scrollingElement.scrollWidth > innerWidth, foco: document.activeElement.dataset.tab || null }; });
    const a = await t();
    di(a.filas === m.numero && m.numero === 3, `${q} · Inicio dice ${m.numero} y salen ${a.filas}`);
    di(!!a.filtro && a.filtro.alto >= 44, `${q} · el filtro «${a.filtro && a.filtro.a}» mide ${a.filtro && Math.round(a.filtro.alto)}`);
    di(!a.desborda, `${q} · Trabajos no desborda`);
    await page.screenshot({ path: path.join(DESTINO, `${ancho}-${rol}-3-trabajos-hoy.png`) });
    if (a.filtro) await page.click('.jobs-filtro-hoy');
    await espera(200);
    const d = await t();
    di(!d.filtro && d.filas === 7 && d.foco === 'por_hacer', `${q} · quitado: ${d.filas} filas, foco en «${d.foco}»`);
    di(errores.length === 0, `${q} · sin errores (${errores.join(' | ')})`);
    await page.close();
  }
}
await browser.close();
srv.close();
console.log(`COMPROBACIONES ${n} · MAL ${mal}`);
process.exitCode = mal ? 1 : 0;
