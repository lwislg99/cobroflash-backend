// scripts/capturas-solicitudes-consultoria.mjs — SCRUM-2159 (S4)
//
// LAS CAPTURAS DE LA TARJETA «Solicitudes de consultoría» de Informes (solo el dueño), a 390 y 1280:
// con solicitudes, vacía y con error.
//
// Uso: `node scripts/capturas-solicitudes-consultoria.mjs`  →  `docs/master/evidencias/SCRUM-2159/`
//
// Datos INVENTADOS y servidor local: no lee ninguna solicitud real. Además de la foto MIDE: si la tarjeta se
// ve, si va justo encima del funnel, si algo se sale de ella (un correo larguísimo va a propósito), si la
// página desborda y si «Reintentar» llega a 44 px. CONTROL: la escena «sin-permiso» contesta 403 y la tarjeta
// NO puede verse. Sale con 1 si algo falla y con 2 si no supo mirar. Los textos los prueba
// `tests/scrum2159b-pantalla-de-las-solicitudes.test.mjs`.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import puppeteer from 'puppeteer-core';
import { servirListas, abrirNavegador, abrirVista } from './_banco-lista.mjs';

const RAIZ = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const DESTINO = path.join(RAIZ, 'docs', 'master', 'evidencias', 'SCRUM-2159');
const SOLICITUDES = [
  { fecha: '2026-12-22T10:20:00.000Z', nombre: 'Marta Ejemplo', empresa: 'Reformas de Ejemplo S.L.', contacto: 'marta@example.com', personas: '6-20', texto: 'Hacemos los presupuestos a mano y cada comercial usa su plantilla.\nQueremos saber por dónde empezar.' },
  { fecha: '2026-12-20T16:05:00.000Z', nombre: 'Pedro Ejemplo', empresa: 'Clima Inventado', contacto: '600 000 000', personas: '1-5', texto: null },
  { fecha: '2026-12-18T08:40:00.000Z', nombre: 'María del Carmen de Ejemplo y Rodríguez de la Invención', empresa: 'Instalaciones Eléctricas y Mantenimiento Integral Inventado del Sur S.L.', contacto: 'administracion.y.presupuestos.departamento.central@instalaciones-inventadas-del-sur.example.com', personas: 'Más de 50', texto: 'Los partes llegan en papel y se pierden.' },
];
const FUNNEL = { steps: { registered: 20, firstQuote: 14, sent: 11, accepted: 7, collected: 4 }, paidVia: {}, quoteCreatedVia: {}, bySource: [], merchants: [] };
const falla = (status) => `(function () { const e = new Error('API ${status}'); e.status = ${status}; throw e; })()`;
const datos = (respuesta) => `(function () {
  return function (ruta) {
    if (/\\/admin\\/plataforma\\/consultoria/.test(ruta)) return ${respuesta};
    if (/\\/admin\\/metrics\\/platform-funnel/.test(ruta)) return ${JSON.stringify(FUNNEL)};
    return {};
  };
})()`;
const ESCENAS = [
  { nombre: 'con-solicitudes', respuesta: JSON.stringify({ solicitudes: SOLICITUDES, hayMas: false }), filas: 3 },
  { nombre: 'vacia', respuesta: JSON.stringify({ solicitudes: [], hayMas: false }), filas: 0 },
  { nombre: 'error', respuesta: falla(500), filas: 0, boton: true },
  { nombre: 'sin-permiso', respuesta: falla(403), oculta: true },
];
const RUTAS = ESCENAS.map((e) => ({ ruta: `/${e.nombre}`, fnVista: 'renderReportsView', modoEmision: 'fiscal', args: '[]', datos: datos(e.respuesta) }));

fs.mkdirSync(DESTINO, { recursive: true });
const { srv, puerto } = await servirListas(path.join(RAIZ, 'public'), RUTAS);
const { browser } = await abrirNavegador(puppeteer);
const filas = [];
try {
  for (const [ancho, alto] of [[390, 844], [1280, 900]]) {
    for (const e of ESCENAS) {
      const { page } = await abrirVista(browser, puerto, `/${e.nombre}`, ancho, alto);
      // El funnel pintado prueba que Informes ha cargado, también cuando la tarjeta no debe verse.
      const llego = await page.waitForFunction("/Funnel de plataforma/.test(document.querySelector('#view-container').textContent)", { timeout: 20000 }).then(() => true, () => false);
      await new Promise((ok) => setTimeout(ok, 300));
      const m = await page.evaluate(() => {
        const t = document.querySelector('[data-rol="solicitudes-consultoria"]');
        if (!t) return { existe: false };
        const visible = t.getBoundingClientRect().height > 0;
        if (visible) t.scrollIntoView({ block: 'start', behavior: 'instant' });
        const c = t.getBoundingClientRect();
        const b = t.querySelector('button');
        return {
          existe: true, visible, caja: [c.left, c.width, c.height].map(Math.round), filas: t.querySelectorAll('li').length,
          encimaDelFunnel: /Funnel de plataforma/.test(t.nextElementSibling?.textContent || ''),
          seSalen: [...t.querySelectorAll('*')].filter((n) => { const r = n.getBoundingClientRect(); return r.right > c.right + 0.5 || n.scrollWidth > n.clientWidth + 1 && getComputedStyle(n).display !== 'inline'; }).length,
          boton: b ? Math.round(b.getBoundingClientRect().height) : null,
          desborde: document.documentElement.scrollWidth > window.innerWidth,
        };
      });
      const fichero = `${e.nombre}-${ancho}.png`;
      if (!e.oculta) await page.screenshot({ path: path.join(DESTINO, fichero) });
      const bien = m.existe && (e.oculta ? !m.visible
        : m.visible && m.filas === e.filas && m.encimaDelFunnel && !m.seSalen && !m.desborde && (e.boton ? m.boton >= 44 : m.boton === null));
      filas.push({ fichero, llego, bien, ...m });
      await page.close();
    }
  }
} finally {
  await browser.close();
  srv.close();
}
for (const f of filas) console.log(JSON.stringify(f));
const ciegas = filas.filter((f) => !f.llego).length;
const malas = filas.filter((f) => f.llego && !f.bien).length;
console.log(`escenas miradas: ${filas.length} de ${ESCENAS.length * 2} · con defecto: ${malas} · sin llegar: ${ciegas}`);
if (malas) process.exitCode = 1;
else if (ciegas || filas.length !== ESCENAS.length * 2) process.exitCode = 2;
