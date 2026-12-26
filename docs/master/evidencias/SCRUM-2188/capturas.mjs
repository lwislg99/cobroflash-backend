// SCRUM-2188 · Los dos avisos de Inicio en un navegador, a 390 y a 1280: YaQu caído con red, y sin red de verdad.
// Uso (desde la raíz): node docs/master/evidencias/SCRUM-2188/capturas.mjs <carpeta de salida>
import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { createRequire } from 'node:module';
const RAIZ = process.cwd();
const { default: puppeteer } = await import(pathToFileURL(createRequire(path.join(RAIZ, 'package.json')).resolve('puppeteer-core')).href);
const { servirListas, abrirNavegador, abrirVista } = await import(pathToFileURL(path.join(RAIZ, 'scripts/_banco-lista.mjs')).href);
const DESTINO = process.argv[2];
if (!DESTINO) { console.log('NO SUPE MIRAR: falta la carpeta de salida'); process.exit(2); }

const ESPERADO = {
  'yaqu-caido': ['No hemos podido cargar tus números. Vuelve a intentarlo en un minuto.',
    'No hemos podido preparar tus albaranes para usarlos sin cobertura. Vuelve a entrar en unos minutos.'],
  'sin-red': ['No pudimos cargar tus métricas. Revisa tu conexión.', 'No hemos podido preparar tus albaranes. Vuelve a entrar con cobertura.'],
};
const { browser } = await abrirNavegador(puppeteer);
fs.mkdirSync(DESTINO, { recursive: true });
const { srv, puerto } = await servirListas(path.join(RAIZ, 'public'), [{ ruta: '/inicio', fnVista: 'renderHomeView', datos: 'function () { return {}; }' }]);
let mal = 0;
for (const ancho of [390, 1280]) {
  for (const caso of Object.keys(ESPERADO)) {
    const { page } = await abrirVista(browser, puerto, '/inicio', ancho, ancho === 390 ? 844 : 900);
    if (caso === 'sin-red') await page.setOfflineMode(true);
    const m = await page.evaluate(async (sinRed) => {
      window.apiRequest = async () => { throw sinRed ? Object.assign(new Error('Failed to fetch'), { sinRed: true }) : Object.assign(new Error('bad_gateway'), { status: 502 }); };
      const caja = document.getElementById('view-container');
      await window.renderHomeView(caja);
      const r = await window.precargarAlbaranes();
      window.precargaUltimoResultado = r;
      await window.pintarPrecargaEnHome(r);
      await new Promise((ok) => setTimeout(ok, 300));
      const alto = (n) => (n ? Math.round(n.getBoundingClientRect().height) : null);
      const aviso = document.getElementById('home-precarga');
      return { onLine: navigator.onLine, texto: caja.innerText.replace(/\s+/g, ' '), desborda: document.documentElement.scrollWidth - document.documentElement.clientWidth,
        avisoAlto: alto(aviso), avisoSeCorta: aviso ? aviso.scrollWidth - aviso.clientWidth : null };
    }, caso === 'sin-red');
    const faltan = ESPERADO[caso].filter((t) => !m.texto.includes(t));
    const sobran = Object.entries(ESPERADO).filter(([k]) => k !== caso).flatMap(([, v]) => v).filter((t) => m.texto.includes(t));
    if (faltan.length || sobran.length || m.desborda > 0 || m.avisoSeCorta > 0) mal++;
    console.log(ancho, caso, JSON.stringify({ onLine: m.onLine, faltan, sobran, desborda: m.desborda, avisoAlto: m.avisoAlto, avisoSeCorta: m.avisoSeCorta }));
    await page.screenshot({ path: path.join(DESTINO, `${ancho}-${caso}.png`), fullPage: true });
    await page.close();
  }
}
srv.close();
await browser.close();
process.exit(mal ? 1 : 0);
