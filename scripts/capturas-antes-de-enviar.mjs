// scripts/capturas-antes-de-enviar.mjs — SCRUM-2169 (S4)
//
// LAS CAPTURAS DE LA PREGUNTA ANTES DE ENVIAR, tras pulsar el botón, ANTES (merge-base de la rama) Y DESPUÉS, a 390
// y 1280: los dos envíos del albarán, «Cobrar el resto» en la lista y en la ficha del trabajo, y Cobros.
//
// Uso: `node scripts/capturas-antes-de-enviar.mjs`  →  `docs/master/evidencias/SCRUM-2169/`
//
// Datos inventados y servidor local: no toca ninguna cuenta y no sale ningún mensaje. Además de la foto MIDE: si la
// pregunta está, si cabe, si a 390 sus dos botones llegan a 44 px, si el botón de origen se ha escondido, si hay
// desborde y cuántos envíos se han pedido. CONTROL POSITIVO: en ANTES el toque SÍ envía (salvo la ficha del trabajo,
// que ya preguntaba); si no, el instrumento no distingue y sale con 2. Sale con 1 si en DESPUÉS algo falla.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import puppeteer from 'puppeteer-core';
import { servirListas, abrirNavegador, abrirVista, arbolDePartida } from './_banco-lista.mjs';

const RAIZ = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const DESTINO = path.join(RAIZ, 'docs', 'master', 'evidencias', 'SCRUM-2169');
const CLIENTE = { id: 3, name: 'Comunidad Los Olivos', phone: '34000000001', mobile: '34000000002', puedeRecibirWhatsApp: true };
const ALBARAN = {
  id: 19, numero: 'AB260019', estado: 'emitido', fecha: '2026-12-09T08:00:00.000Z', lugarEntrega: 'Calle Mayor 4, Getafe',
  lineas: [{ concepto: 'Sustituir bajante de PVC', cantidad: 1, unidad: 'ud' }], customer: CLIENTE,
  job: { id: 42, titulo: 'Cambio de bajante', direccion: null }, estadoFacturacion: 'sin_facturar',
  modoValoracion: 'SIN_VALORAR', pendientes: [], enviadoParaFirma: false, cabenMasFotos: true,
};
const TRABAJO = {
  id: 42, status: 'terminado', createdAt: '2026-11-20T09:00:00Z', scheduledAt: '2026-11-21T09:00:00Z', titulo: 'Cambio de bajante',
  customer: CLIENTE, asignados: [], tecnicos: [], operario: null, gastos: [], notes: '', partes: [], albaranes: [], direccion: null,
  quote: { currency: 'EUR', total: 1450 }, totalAceptado: 1450, importeReferencia: 1450, totalCobrado: 725, tipoOperacion: 'OPERACIONES_SUELTAS', invoices: [],
  remaining: { amount: 725, currency: 'EUR' }, pendingStagesCount: 1, nextStage: { label: 'Final', amount: 725, currency: 'EUR' },
};
const COBRO = {
  origen: 'charge', id: 900, fecha: '2026-12-09T10:00:00.000Z', cliente: CLIENTE.name, concepto: 'Cambio de bajante', importe: '1450.00',
  moneda: 'EUR', metodo: 'card', metodoCubo: 'card', estado: 'paid', referencia: null, numero: null, tipo: null, invoiceId: null, chargeId: 900,
  correoNoSalio: { invoiceId: 7000, clase: 'invoice', nombre: CLIENTE.name, correo: 'administracion@losolivos.invalid' },
};
const datos = (ficha, lista) => `(function () {
  window.__envios = 0;
  return function (ruta, opciones) {
    if (opciones && opciones.method === 'POST') { window.__envios += 1; return { ok: true, sent: true, amount: 725, currency: 'EUR', whatsapp: { sent: true } }; }
    if (/\\/admin\\/team|\\/fotos$|gastos|partes/.test(ruta)) return [];
    if (/\\/admin\\/merchant/.test(ruta)) return { id: 1, name: 'Fontanería Soler', defaultCurrency: 'EUR', country: 'ES', timezone: 'Europe/Madrid' };
    return ${JSON.stringify(lista || ficha)};
  };
})()`;
const RUTAS = [
  { ruta: '/albaran', fnVista: 'renderAlbaranDetailView', modoEmision: 'fiscal', args: '[19]', datos: datos(ALBARAN) },
  { ruta: '/albaran-firmado', fnVista: 'renderAlbaranDetailView', modoEmision: 'fiscal', args: '[19]', datos: datos({ ...ALBARAN, estado: 'firmado', firmadoAt: '2026-12-09T10:00:00.000Z' }) },
  { ruta: '/trabajo', fnVista: 'renderJobDetailView', modoEmision: 'fiscal', args: '[42]', datos: datos(TRABAJO) },
  { ruta: '/trabajos', fnVista: 'renderJobsView', modoEmision: 'fiscal', args: '[]', datos: datos(null, [TRABAJO]) },
  { ruta: '/cobros', fnVista: 'renderCobrosView', modoEmision: 'fiscal', args: '[]', datos: datos(null, [COBRO]) },
];
// `yaPreguntaba`: la ficha del trabajo confirmaba desde SCRUM-1907b; lo nuevo ahí es la frase de la factura.
const ESCENAS = [
  { nombre: 'albaran-para-firmar', ruta: '/albaran', accion: 'btnEnviarFirmar' },
  { nombre: 'albaran-por-whatsapp', ruta: '/albaran-firmado', accion: 'btnWhatsApp' },
  { nombre: 'trabajo-cobrar-el-resto', ruta: '/trabajo', accion: 'cta', yaPreguntaba: true },
  { nombre: 'lista-cobrar-el-resto', ruta: '/trabajos', rotulo: 'Cobrar el resto', todos: true },
  { nombre: 'cobros-enviar-de-nuevo', ruta: '/cobros', rotulo: 'Enviar de nuevo' },
];
const QUIETO = "document.getAnimations().every((a) => a.playState !== 'running')";

fs.mkdirSync(DESTINO, { recursive: true });
const antes = arbolDePartida(RAIZ, 'antes-2169');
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
          // El «⋯» y la pestaña «Todos» se abren primero si el botón vive dentro; el botón se marca para medirlo después.
          const pulsado = await page.evaluate(async (e) => {
            const espera = () => new Promise((ok) => setTimeout(ok, 150));
            const ver = () => [...document.querySelectorAll('button')].find((b) => (e.accion ? b.dataset.accion === e.accion : b.textContent.includes(e.rotulo)));
            if (e.todos) { document.querySelector('button[data-tab="all"]')?.click(); await espera(); }
            if (!ver() || !ver().getClientRects().length) { document.querySelector('.overflow-trigger')?.click(); await espera(); }
            const b = ver();
            if (!b) return false;
            b.scrollIntoView({ block: 'center' });
            b.setAttribute('data-origen', '');
            b.click();
            return true;
          }, e);
          await new Promise((ok) => setTimeout(ok, 300));
          const m = await page.evaluate(() => {
            const caja = document.querySelector('[data-confirmar-envio]');
            const r = caja && caja.getBoundingClientRect();
            const origen = document.querySelector('[data-origen]');
            return {
              envios: window.__envios,
              frase: caja ? [...caja.querySelectorAll('p')].map((p) => p.textContent).join(' ') : null,
              caja: r ? [r.left, r.top, r.width, r.height].map(Math.round) : null,
              cabe: r ? r.left >= 0 && r.right <= window.innerWidth && r.top >= 0 && r.bottom <= window.innerHeight : null,
              botones: caja ? [...caja.querySelectorAll('button')].map((b) => `${b.textContent} ${Math.round(b.getBoundingClientRect().height)}px`) : [],
              bajos: caja ? [...caja.querySelectorAll('button')].filter((b) => b.getBoundingClientRect().height < 44).length : 0,
              origenALaVista: !!origen && origen.getBoundingClientRect().height > 0,
              // La página recorta lo que se sale: se mira también si el texto cabe en su propia caja.
              textoFuera: caja ? [...caja.querySelectorAll('p')].filter((p) => p.scrollWidth > p.clientWidth + 1).length : 0,
              desborde: document.documentElement.scrollWidth > window.innerWidth,
            };
          });
          const fichero = `${e.nombre}-${etiqueta}-${ancho}.png`;
          await page.screenshot({ path: path.join(DESTINO, fichero) });
          filas.push({ fichero, etiqueta, ancho, yaPreguntaba: !!e.yaPreguntaba, pulsado, errores: errores.length, ...m });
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
const malas = despues.filter((f) => f.pulsado && (!f.caja || !f.cabe || f.envios || (f.ancho === 390 && f.bajos) || f.origenALaVista || f.textoFuera || f.desborde || f.errores));
const ciegas = filas.filter((f) => !f.pulsado || (f.etiqueta === 'antes' && !f.yaPreguntaba && (f.caja || f.envios !== 1)));
console.log(`capturas: ${filas.length} de ${ESCENAS.length * 4} · después con defecto: ${malas.length} · ciegas (sin botón, o «antes» que no envía al primer toque): ${ciegas.length}`);
if (malas.length) process.exitCode = 1;
else if (ciegas.length || filas.length !== ESCENAS.length * 4) process.exitCode = 2;
