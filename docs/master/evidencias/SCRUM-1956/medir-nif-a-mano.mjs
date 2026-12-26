// SCRUM-1956u · BANCO de navegador de «escribir a mano el NIF» en la vista previa del importador, a 390 y a 1280.
// El panel de este árbol servido en loopback y el plan del motor REAL de `dist/`. Sin base, sin yaqu.app, datos inventados.
//   node docs/master/evidencias/SCRUM-1956/medir-nif-a-mano.mjs <carpeta de capturas>
// Mide: controles ≥44 px, nada se sale de su caja ni de la página, contraste ≥4,5, nombre accesible con su fila, y que
// el teclado no pierde el sitio al repintar. Salidas: 0 de acuerdo · 1 hallazgo · 2 no supe medir.
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import { createRequire } from 'node:module';
import { fileURLToPath, pathToFileURL } from 'node:url';

const RAIZ = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..', '..', '..');
const desde = (rel) => pathToFileURL(path.join(RAIZ, rel)).href;
const requerir = createRequire(path.join(RAIZ, 'package.json'));
const puppeteer = requerir('puppeteer-core');
const { lanzarNavegador } = await import(desde('scripts/_navegador.mjs'));
const { levantarServidor } = await import(desde('scripts/_servidor.mjs'));
const { esperarFuentes, cegueraDeLaFuente } = await import(desde('scripts/_hojas-del-panel.mjs'));
const M = requerir('./dist/modules/system/domain/importadorClientes/motor.js');

const OUT = process.argv[2];
if (!OUT) { console.error('uso: medir-nif-a-mano.mjs <carpeta de capturas>'); process.exit(2); }
fs.mkdirSync(OUT, { recursive: true });
const CSV = ['Nombre;Móvil;NIF', 'Comunidad de Propietarios Avenida de la Constitución 125;34000550101;12345678A', 'Luis Reservado;34000550102;23456789D',
  'Talleres Reservados SL;34000550103;A58818502', 'Pepe Reservado;34000550104;no tiene'].join('\n');
const TIPOS = { '.css': 'text/css', '.js': 'application/javascript', '.html': 'text/html', '.svg': 'image/svg+xml', '.woff2': 'font/woff2' };
const ME = { id: 1, email: 'qa@test.local', name: 'QA 1956', plan: 'pro', role: 'admin', onboardingCompleted: true, subscriptionStatus: 'active' };

const srv = http.createServer(async (req, res) => {
  const json = (o, st = 200) => { res.writeHead(st, { 'content-type': 'application/json' }); res.end(JSON.stringify(o)); };
  const u = req.url.split('?')[0];
  if (req.method === 'POST' && u === '/admin/customers/import/analizar') {
    let c = ''; for await (const t of req) c += t;
    const b = JSON.parse(c);
    const tabla = await M.leerFichero(Buffer.from(b.fichero, 'base64'), b.codificacion);
    if (b.mapeo && !M.mapeoValido(tabla, b.mapeo)) return json({ error: 'mapeo_no_valido' }, 400);
    return json({ ok: true, huella: 'h', codificacion: tabla.codificacion, ...(b.mapeo ? M.planConMapeo(tabla, b.mapeo, []) : await M.analizar(tabla, {})) });
  }
  if (req.method !== 'GET') return json({ error: 'no_en_el_banco' }, 405);
  if (u === '/admin/me') return json(ME);
  if (u === '/admin/merchant') return json({ id: 1, name: 'QA 1956', defaultCurrency: 'EUR' });
  if (u.startsWith('/admin/')) return json([]);
  const f = path.join(RAIZ, 'public', u);
  if (!fs.existsSync(f) || !fs.statSync(f).isFile()) { res.writeHead(404); return res.end(); }
  res.writeHead(200, { 'content-type': TIPOS[path.extname(f)] || 'application/octet-stream' });
  return res.end(fs.readFileSync(f));
});
const PUERTO = await levantarServidor(srv, 0);

// Dentro de la página.
function medir() {
  const lum = (c) => { const [r, g, b] = c.match(/[\d.]+/g).map(Number).map((x) => { const s = x / 255; return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4; }); return 0.2126 * r + 0.7152 * g + 0.0722 * b; };
  const fondo = (e) => { for (let x = e; x; x = x.parentElement) { const b = getComputedStyle(x).backgroundColor; if (b !== 'transparent' && !/, 0\)$/.test(b)) return b; } return 'rgb(255,255,255)'; };
  const lista = document.querySelector('#imp-filas');
  return {
    pagina: [document.documentElement.scrollWidth, innerWidth], lista: [lista.scrollWidth, lista.clientWidth],
    piezas: [...document.querySelectorAll('.imp-nif input, .imp-nif button, .imp-nif p, .imp-nif label')].map((e) => {
      const r = e.getBoundingClientRect(); const c = e.closest('.imp-nif').getBoundingClientRect(); const cs = getComputedStyle(e);
      const a = lum(cs.color); const b = lum(fondo(e));
      return { id: e.id || e.className, control: /INPUT|BUTTON/.test(e.tagName), alto: r.height, ancho: r.width, letra: cs.fontSize,
        fuera: r.right > c.right + 1 || r.left < c.left - 1, corta: e.tagName !== 'INPUT' && e.scrollWidth > e.clientWidth + 1 && cs.display !== 'inline',
        contraste: Math.round(((Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05)) * 100) / 100,
        nombre: (e.getAttribute('aria-labelledby') || '').split(' ').filter(Boolean).map((i) => document.getElementById(i)?.textContent).join(' ') };
    }),
  };
}

const hallazgos = []; const ciegos = [];
const nav = await lanzarNavegador(puppeteer, { headless: 'new' });
try {
  for (const [ancho, vista] of [[390, { width: 390, height: 844, isMobile: true, hasTouch: true, deviceScaleFactor: 2 }], [1280, { width: 1280, height: 900 }]]) {
    const pag = await nav.newPage();
    pag.on('pageerror', (e) => ciegos.push(`@${ancho} error en la página: ${e.message}`));
    await pag.setBypassServiceWorker(true);
    await pag.setViewport(vista);
    await pag.goto(`http://127.0.0.1:${PUERTO}/dashboard/index.html#customers`, { waitUntil: 'networkidle0' });
    await pag.waitForFunction(() => typeof window.abrirImportadorVistaPrevia === 'function');
    await pag.evaluate((csv) => { window.abrirImportadorVistaPrevia(); document.querySelector('#imp-pegar').value = csv; document.querySelector('#imp-seguir').click(); }, CSV);
    await pag.waitForSelector('.imp-nif');
    const sinLetra = cegueraDeLaFuente(await esperarFuentes(pag), 'el importador');
    if (sinLetra) ciegos.push(`@${ancho} ${sinLetra}`);
    const mirar = async (paso) => {
      await new Promise((r) => setTimeout(r, 400));
      const m = await pag.evaluate(medir);
      if (!m.piezas.length) ciegos.push(`@${ancho} ${paso}: 0 piezas`);
      const mal = (t) => hallazgos.push(`@${ancho} ${paso}: ${t}`);
      if (m.pagina[0] > m.pagina[1]) mal(`la página desborda ${m.pagina}`);
      if (m.lista[0] > m.lista[1]) mal(`la lista desborda ${m.lista}`);
      for (const p of m.piezas) {
        if (p.control && p.alto < 44) mal(`${p.id} mide ${p.alto} px de alto`);
        if (p.fuera || p.corta) mal(`${p.id} se sale o se corta`);
        if (p.contraste < 4.5) mal(`${p.id} contraste ${p.contraste}`);
        if (p.control && !/ Fila \d+$/.test(p.nombre)) mal(`${p.id} no dice su fila: «${p.nombre}»`);
        if (ancho === 390 && /campo/.test(p.id) && parseFloat(p.letra) < 16) mal(`${p.id} letra ${p.letra}: iOS haría zoom`);
      }
      await pag.evaluate(() => document.querySelector('#imp-filas').scrollIntoView({ block: 'center' }));
      await pag.screenshot({ path: path.join(OUT, `${ancho}-${paso}.png`) });
      console.log(`@${ancho} ${paso} · ${m.piezas.length} piezas · alto mínimo ${Math.min(...m.piezas.filter((p) => p.control).map((p) => p.alto))} · contraste mínimo ${Math.min(...m.piezas.map((p) => p.contraste))}`);
    };
    const foco = async (espera) => { await new Promise((r) => setTimeout(r, 400)); const f = await pag.evaluate(() => document.activeElement.id); if (f !== espera) hallazgos.push(`@${ancho} el foco está en «${f}» y no en ${espera}`); };
    await mirar('1-propuesta');
    await pag.focus('#imp-nif-usar-2-2');
    await pag.keyboard.press('Enter');
    await pag.waitForSelector('.imp-nif-ok');
    await foco('imp-nif-campo-2-2');
    await pag.focus('#imp-nif-campo-5-2');
    await pag.evaluate(() => document.activeElement.select());
    await pag.keyboard.type('1234');
    await pag.keyboard.press('Enter');
    await pag.waitForSelector('#imp-nif-mal-5-2');
    await foco('imp-nif-campo-5-2');
    const seVe = await pag.evaluate(() => { const e = document.querySelector('#imp-nif-mal-5-2').getBoundingClientRect(); const l = document.querySelector('#imp-filas').getBoundingClientRect(); return e.top >= l.top && e.bottom <= l.bottom; });
    if (!seVe) hallazgos.push(`@${ancho} «tampoco es válido» queda fuera de la parte visible de la lista`);
    await mirar('2-corregida-y-otra-que-no-vale');
    // El NIF de la fila 3: cede la corregida.
    await pag.evaluate(() => { const c = document.querySelector('#imp-nif-campo-5-2'); c.value = '23456789D'; document.querySelector('#imp-nif-guardar-5-2').click(); });
    await pag.waitForSelector('.imp-fila[data-fila="5"][data-estado="ignorada"]');
    await mirar('3-repetida-cede');
    // CONTROL POSITIVO: un botón de 20 px tiene que salir.
    const visto = await pag.evaluate((f) => { document.querySelector('.imp-nif-guardar').style.cssText = 'min-height:0;height:20px'; return new Function(`return (${f})()`)().piezas.some((p) => p.control && p.alto < 44); }, medir.toString());
    if (!visto) ciegos.push(`@${ancho} CONTROL: el botón de 20 px no sale`);
    await pag.close();
  }
} finally { await nav.close(); srv.close(); }
hallazgos.forEach((h) => console.log('HALLAZGO', h));
ciegos.forEach((c) => console.log('CIEGO', c));
const salida = hallazgos.length ? 1 : ciegos.length ? 2 : 0;
console.log('salida', salida);
process.exit(salida);
