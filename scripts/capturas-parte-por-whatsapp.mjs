// scripts/capturas-parte-por-whatsapp.mjs — SCRUM-1688
//
// «Enviar por WhatsApp» en la ficha del parte firmado, a 390 y 1280: el botón, la pregunta, enviado y sin
// teléfono. Uso: `node scripts/capturas-parte-por-whatsapp.mjs` → `docs/master/evidencias/SCRUM-1688/`
//
// Los scripts REALES del panel en un navegador de verdad (`_banco-lista.mjs`), con la red doblada: no sale
// ningún WhatsApp. MIDE: 44 px de alto al pulgar y que la página no se ensancha. Sale con 1 si no se cumple.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import puppeteer from 'puppeteer-core';
import { servirListas, abrirNavegador, abrirVista } from './_banco-lista.mjs';

const RAIZ = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const DESTINO = path.join(RAIZ, 'docs', 'master', 'evidencias', 'SCRUM-1688');
// Teléfono del rango imposible (prefijo 340, SCRUM-262).
const ENVIO = { nombre: 'Comunidad de Propietarios Los Olivos', telefono: '34000111222', enviado: null };
const PARTE = {
  id: 13, jobId: 7, customerId: 3, numero: 'PT-2026-013', clienteNombre: ENVIO.nombre, fecha: '2026-12-23T08:00:00.000Z',
  obra: 'Sala de calderas', referencia: '', entrada: '09:00', salida: '11:30', desplazamientos: 1, kilometros: 12, tecnicos: ['Israel'], tipo: 'averia',
  lineas: [{ bloque: 'mano_obra', unds: 2, descripcion: 'Sustitución de la bomba de recirculación' }],
  notas: '', estado: 'firmado', firmadoPorNombre: 'Ana Ruiz', firmadoTecnicoNombre: 'Israel',
  firmoElCliente: true, firmoElTecnico: true, firmasCompletas: true,
  puedeEditarContenido: { ok: false, motivo: 'firmado' }, puedeEditarPrecios: { ok: true, motivo: null }, envioWhatsApp: ENVIO,
};
const CASOS = {
  boton: PARTE,
  pregunta: PARTE,
  enviado: { ...PARTE, envioWhatsApp: { ...ENVIO, enviado: { fecha: '23 de diciembre de 2026', hora: '13:05' } } },
  'sin-telefono': { ...PARTE, envioWhatsApp: { ...ENVIO, telefono: null } },
};
fs.mkdirSync(DESTINO, { recursive: true });
const { browser } = await abrirNavegador(puppeteer);
const banco = await servirListas(path.join(RAIZ, 'public'), Object.entries(CASOS).map(([caso, parte]) => ({
  ruta: `/${caso}`, fnVista: 'renderParteDetailView', args: '[13]',
  datos: `(function (ruta) { return /\\/admin\\/partes\\/13$/.test(ruta) ? ${JSON.stringify(parte)} : {}; })`,
})));
let salida = 0;
try {
  for (const [ancho, alto] of [[390, 844], [1280, 900]]) {
    for (const caso of Object.keys(CASOS)) {
      const { page, errores } = await abrirVista(browser, banco.puerto, `/${caso}`, ancho, alto);
      if (caso === 'pregunta' || caso === 'sin-telefono') await page.click('[data-parte-whatsapp]');
      await page.waitForFunction("document.getAnimations().every((a) => a.playState !== 'running')", { timeout: 5000 }).catch(() => {});
      const m = await page.evaluate(() => {
        const zona = document.querySelector('[data-parte-salida-whatsapp]');
        if (!zona) return null;
        zona.scrollIntoView({ block: 'center' });
        return {
          texto: zona.innerText.replace(/\n+/g, ' / '),
          altos: [...zona.querySelectorAll('button')].filter((b) => b.offsetParent).map((b) => Math.round(b.getBoundingClientRect().height)),
          desborda: document.documentElement.scrollWidth - window.innerWidth,
        };
      });
      await page.screenshot({ path: path.join(DESTINO, `${caso}-${ancho}.png`) });
      console.log(ancho, caso, JSON.stringify(m), errores.length ? `errores: ${errores.join(' | ')}` : '');
      if (!m || errores.length || m.desborda > 0 || (ancho < 768 && m.altos.some((a) => a < 44))) { salida = 1; console.error(`🔴 ${caso} ${ancho} no cumple`); }
      await page.close();
    }
  }
} finally {
  await browser.close();
}
process.exit(salida);
