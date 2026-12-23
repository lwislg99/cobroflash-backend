// scripts/capturas-emitir-albaran.mjs — SCRUM-1748 (S4)
//
// LAS CAPTURAS DE LA CONFIRMACIÓN ANTES DE EMITIR, tras pulsar «Emitir», ANTES (merge-base de la rama) Y
// DESPUÉS, a 390 y 1280, en las dos fichas que emiten: la del albarán y la del trabajo.
//
// Uso: `node scripts/capturas-emitir-albaran.mjs`  →  `docs/master/evidencias/SCRUM-1748/`
//
// Datos inventados y servidor local: no toca ninguna cuenta. Además de la foto MIDE: si la caja está, si cabe,
// si a 390 los dos botones llegan a 44 px (el mínimo táctil; en escritorio miden lo que toda `.btn-primary`), si el botón de origen se ha escondido, si hay desborde y cuántas veces se
// ha llamado a `/emitir`. CONTROL POSITIVO: en ANTES no hay caja y el toque SÍ emite; si no, el instrumento no
// distingue y sale con 2. Sale con 1 si en DESPUÉS algo falla. Que «Cancelar» no emita y «Emitir albarán» sí lo
// prueba `tests/scrum1748-confirmar-antes-de-emitir.test.mjs`.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import puppeteer from 'puppeteer-core';
import { servirListas, abrirNavegador, abrirVista, arbolDePartida } from './_banco-lista.mjs';

const RAIZ = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const DESTINO = path.join(RAIZ, 'docs', 'master', 'evidencias', 'SCRUM-1748');
const LINEAS = [{ concepto: 'Sustituir bajante de PVC', cantidad: 1, unidad: 'ud' }, { concepto: 'Mano de obra', cantidad: 3, unidad: 'h' }];
const ALBARAN = {
  id: 19, numero: 'AB260019', estado: 'borrador', fecha: '2026-12-09T08:00:00.000Z', lugarEntrega: 'Calle Mayor 4, Getafe',
  lineas: LINEAS, customer: { id: 3, name: 'Comunidad Los Olivos', puedeRecibirWhatsApp: true },
  job: { id: 42, titulo: 'Cambio de bajante', direccion: null }, estadoFacturacion: 'sin_facturar',
  modoValoracion: 'SIN_VALORAR', pendientes: [], enviadoParaFirma: false, cabenMasFotos: true,
};
const TRABAJO = {
  id: 42, status: 'en_curso', createdAt: '2026-11-20T09:00:00Z', scheduledAt: '2026-11-21T09:00:00Z', titulo: 'Cambio de bajante',
  customer: { id: 3, name: 'Comunidad Los Olivos', phone: '34000000001', mobile: null }, asignados: [], operario: null,
  gastos: [], notes: '', partes: [], quote: null, direccion: null, totalAceptado: 0, totalCobrado: 0,
  tipoOperacion: 'OPERACIONES_SUELTAS', invoices: [], remaining: null, pendingStagesCount: 0, nextStage: null,
  albaranes: [{ id: 19, numero: 'AB260019', estado: 'borrador', fecha: '2026-12-09T08:00:00.000Z', lineas: LINEAS, modoValoracion: 'SIN_VALORAR', estadoFacturacion: 'sin_facturar' }],
};
const datos = (ficha) => `(function () {
  window.__emitidos = 0;
  return function (ruta, opciones) {
    if (opciones && opciones.method === 'POST') { if (/\\/emitir$/.test(ruta)) window.__emitidos += 1; return { ok: true }; }
    if (/\\/admin\\/team|\\/fotos$|gastos|partes/.test(ruta)) return [];
    if (/\\/admin\\/merchant/.test(ruta)) return { id: 1, name: 'Fontanería Soler', defaultCurrency: 'EUR', country: 'ES', timezone: 'Europe/Madrid' };
    return ${JSON.stringify(ficha)};
  };
})()`;
const RUTAS = [
  { ruta: '/albaran', fnVista: 'renderAlbaranDetailView', modoEmision: 'fiscal', args: '[19]', datos: datos(ALBARAN) },
  { ruta: '/trabajo', fnVista: 'renderJobDetailView', modoEmision: 'fiscal', args: '[42]', datos: datos(TRABAJO) },
];
const ESCENAS = [
  { nombre: 'ficha-albaran', ruta: '/albaran', boton: '[data-accion="btnEmitir"]' },
  { nombre: 'ficha-trabajo', ruta: '/trabajo', boton: '[data-accion="cta"]' },
];
const QUIETO = "document.getAnimations().every((a) => a.playState !== 'running')";

fs.mkdirSync(DESTINO, { recursive: true });
const antes = arbolDePartida(RAIZ, 'antes-1748');
if (!antes.publico) { console.error('🔴 NO SUPE MIRAR: no resuelvo el merge-base de la rama'); process.exit(2); }
const { browser } = await abrirNavegador(puppeteer);
const filas = [];
try {
  for (const [etiqueta, publico] of [['antes', antes.publico], ['despues', path.join(RAIZ, 'public')]]) {
    const { srv, puerto } = await servirListas(publico, RUTAS);
    try {
      for (const [ancho, alto] of [[390, 844], [1280, 900]]) {
        for (const e of ESCENAS) {
          const { page, errores } = await abrirVista(browser, puerto, e.ruta, ancho, alto);
          await page.waitForFunction(QUIETO, { timeout: 20000 });
          const pulsado = await page.evaluate((s) => { const b = document.querySelector(s); if (!b) return false; b.click(); return true; }, e.boton);
          await new Promise((ok) => setTimeout(ok, 300));
          const m = await page.evaluate((s) => {
            const caja = document.querySelector('[data-confirmar-emision]');
            const r = caja && caja.getBoundingClientRect();
            const origen = document.querySelector(s);
            return {
              emitidos: window.__emitidos,
              caja: r ? [r.left, r.top, r.width, r.height].map(Math.round) : null,
              cabe: r ? r.left >= 0 && r.right <= window.innerWidth && r.top >= 0 && r.bottom <= window.innerHeight : null,
              botones: caja ? [...caja.querySelectorAll('button')].map((b) => `${b.textContent} ${Math.round(b.getBoundingClientRect().height)}px`) : [],
              bajos: caja ? [...caja.querySelectorAll('button')].filter((b) => b.getBoundingClientRect().height < 44).length : 0,
              origenALaVista: !!origen && origen.getBoundingClientRect().height > 0,
              desborde: document.documentElement.scrollWidth > window.innerWidth,
            };
          }, e.boton);
          const fichero = `${e.nombre}-${etiqueta}-${ancho}.png`;
          await page.screenshot({ path: path.join(DESTINO, fichero) });
          filas.push({ fichero, etiqueta, ancho, pulsado, errores: errores.length, ...m });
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
const malas = despues.filter((f) => f.pulsado && (!f.caja || !f.cabe || f.emitidos || (f.ancho === 390 && f.bajos) || f.origenALaVista || f.desborde || f.errores));
const ciegas = filas.filter((f) => !f.pulsado || (f.etiqueta === 'antes' && (f.caja || f.emitidos !== 1)));
console.log(`capturas: ${filas.length} de ${ESCENAS.length * 4} · después con defecto: ${malas.length} · ciegas (sin botón, o «antes» que no emite al primer toque): ${ciegas.length}`);
if (malas.length) process.exitCode = 1;
else if (ciegas.length || filas.length !== ESCENAS.length * 4) process.exitCode = 2;
