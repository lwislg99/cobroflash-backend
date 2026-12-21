#!/usr/bin/env node
// docs/master/evidencias/SCRUM-2110/medir-2110.mjs — SCRUM-2110 (ayudante del orquestador, 21-dic-2026)
//
// EL DESPLEGABLE DE CADA COLUMNA DEL IMPORTADOR DE PRODUCTOS, EN NAVEGADOR, A 390 Y A 1280.
//
// ── EL DEFECTO (yaqu.app, 21-dic-2026) ─────────────────────────────────────────────────────────
// En la vista previa del importador de productos, el desplegable CERRADO de la columna «Descatalogado»
// se lee «De baja (“Sí” = …» a 390 px. El texto es firmado (SCRUM-1656 c.23779) y NO se toca: lo que
// falla es que la celda de la tabla no deja al desplegable el ancho que su texto pide.
//
// ── QUÉ MIDE ───────────────────────────────────────────────────────────────────────────────────
// El panel real (CSS y JS de este árbol) servido por un servidor propio; el plan, del motor REAL de
// `dist/` (`prepararImportacion` + `fichaDeProductos`, lo mismo que llama la ruta); el fichero, un .xlsx
// sintético hecho aquí (y, para la vecina de clientes, el motor real de clientes). Sin BD, sin red, sin
// yaqu.app. Para cada `select.imp-rol`:
//   ① la opción ELEGIDA cabe: el ancho del desplegable ≥ el que el NAVEGADOR le da a una copia suya con
//      `width:auto` y solo esa opción (el ancho natural de un <select> es el de su opción más ancha);
//   ② CUALQUIER opción cabe: lo mismo con todas las opciones (si la persona elige otra, también se lee).
// Y además: la PÁGINA no desborda en horizontal (la tabla sí puede: su caja tiene scroll).
// Segunda sonda, independiente: el ancho del texto elegido en un <span> con la letra computada del
// desplegable, contra su caja de contenido. Si la copia dice «cabe» y el span dice «no cabe», las dos
// sondas discrepan y sale 2 (no supe medir).
//
// ── CONTROL POSITIVO SEMBRADO ──────────────────────────────────────────────────────────────────
// En cada página, después de medir, se mete en la celda de la columna «Descatalogado» (en clientes, la
// primera) un desplegable gemelo forzado a 60 px. Si ① no lo ve recortado, sale 2: el detector está ciego.
//
// Uso: node docs/master/evidencias/SCRUM-2110/medir-2110.mjs [carpeta-de-capturas] [prefijo]
//      (sin carpeta, no hace capturas). Salidas: 0 de acuerdo · 1 hallazgo · 2 no supe medir.
// Datos 100 % sintéticos.
import fs from 'node:fs';
import path from 'node:path';
import http from 'node:http';
import os from 'node:os';
import { createRequire } from 'node:module';
import { fileURLToPath, pathToFileURL } from 'node:url';

const RAIZ = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..', '..', '..');
const desde = (rel) => pathToFileURL(path.join(RAIZ, rel)).href;
const require_ = createRequire(path.join(RAIZ, 'package.json'));
const puppeteer = require_('puppeteer-core');
const { lanzarNavegador } = await import(desde('scripts/_navegador.mjs'));
const { levantarServidor } = await import(desde('scripts/_servidor.mjs'));
const { TIPOS_DE_FUENTE, esperarFuentes, cegueraDeLaFuente, decirFuente } = await import(desde('scripts/_hojas-del-panel.mjs'));
const { xlsxDe } = await import(desde('tests/_xlsx-de-prueba.mjs'));
const { prepararImportacion } = require_('./dist/modules/system/domain/importadorCatalogo/peticion.js');
const { fichaDeProductos } = require_('./dist/modules/system/domain/importadorCatalogo/productos.js');
const MC = require_('./dist/modules/system/domain/importadorClientes/motor.js');

const [, , DIR_CAPTURAS, PREFIJO = 'medida'] = process.argv;
const ANCHOS = { 390: { width: 390, height: 844, isMobile: true, hasTouch: true }, 1280: { width: 1280, height: 800 } };
const filas = (...fs_) => fs_.map((f, i) => [i + 1, f]);

// Productos: el fichero del hallazgo (tres columnas) y uno más ancho (seis), para que el arreglo no dependa de que
// sobre sitio. Clientes: la VECINA, que comparte el CSS del desplegable (no tiene «De baja»; mide ① ② y la página).
const CASOS = [
  { id: 'productos-3col', abrir: 'productos', deBaja: true },
  { id: 'productos-6col', abrir: 'productos', deBaja: true },
  { id: 'clientes-4col', abrir: 'clientes', deBaja: false },
];
const FICHEROS = {
  'productos-3col': filas(
    ['Nombre', 'Precio sin IVA', 'Descatalogado'],
    ['QA Tubo 2110', 2.5, 'No'], ['QA Codo 2110', 1.1, 'Sí'], ['QA Llave 2110', 3, 'No'],
  ),
  'productos-6col': filas(
    ['Referencia', 'Nombre', 'Descripción', 'Precio sin IVA', 'Unidad', 'Descatalogado'],
    ['QA-001', 'QA Tubo 2110', 'Tubo de prueba', 2.5, 'ud', 'No'],
    ['QA-002', 'QA Codo 2110', 'Codo de prueba', 1.1, 'ud', 'Sí'],
    ['QA-003', 'QA Llave 2110', 'Llave de prueba', 3, 'ud', 'No'],
  ),
  'clientes-4col': filas(
    ['Nombre', 'Teléfono', 'Email', 'Dirección'],
    ['QA Cliente Uno 2110', '+34000000101', 'qa-2110-1@example.com', 'C/ Prueba 1'],
    ['QA Cliente Dos 2110', '+34000000102', 'qa-2110-2@example.com', 'C/ Prueba 2'],
  ),
};

const ME = { id: 1, email: 'demo@yaqu.app', name: 'QA 2110', plan: 'pro', role: 'admin', onboardingCompleted: true, subscriptionStatus: 'active', voiceEnabled: false };
const peticionesAnalizar = [];

function arrancarServidor() {
  const json = (res, o, st = 200) => { res.writeHead(st, { 'content-type': 'application/json' }); res.end(JSON.stringify(o)); };
  const srv = http.createServer((req, res) => {
    const u = req.url.split('?')[0];
    if (req.method === 'POST' && u === '/admin/products/import/analizar') {
      let cuerpo = '';
      req.on('data', (c) => { cuerpo += c; });
      req.on('end', async () => {
        peticionesAnalizar.push(u);
        const p = await prepararImportacion(JSON.parse(cuerpo || '{}'), fichaDeProductos, 'analizar');
        if (!p.ok) return json(res, { error: p.error }, p.status);
        return json(res, { ok: true, huella: p.huella, codificacion: p.tabla.codificacion, ...p.plan });
      });
      return undefined;
    }
    if (req.method === 'POST' && u === '/admin/customers/import/analizar') {
      let cuerpo = '';
      req.on('data', (c) => { cuerpo += c; });
      req.on('end', async () => {
        peticionesAnalizar.push(u);
        const b = JSON.parse(cuerpo || '{}');
        const tabla = await MC.leerFichero(Buffer.from(b.fichero, 'base64'), b.codificacion);
        const plan = b.mapeo ? MC.planConMapeo(tabla, b.mapeo, b.excluidas ?? []) : await MC.analizar(tabla, {});
        return json(res, { ok: true, huella: 'h', codificacion: tabla.codificacion, ...plan });
      });
      return undefined;
    }
    if (req.method !== 'GET') return json(res, { error: 'no_en_el_banco' }, 405);
    if (u === '/admin/me') return json(res, ME);
    if (u === '/admin/merchant') return json(res, { id: 1, name: 'QA 2110', defaultCurrency: 'EUR' });
    if (u.startsWith('/admin/')) return json(res, []);
    const f = path.join(RAIZ, 'public', u.replace(/^\//, ''));
    if (fs.existsSync(f) && fs.statSync(f).isFile()) {
      const ext = path.extname(f);
      if (TIPOS_DE_FUENTE[ext]) { res.writeHead(200, { 'content-type': TIPOS_DE_FUENTE[ext] }); return res.end(fs.readFileSync(f)); }
      const tipo = ext === '.css' ? 'text/css' : ext === '.js' ? 'application/javascript' : ext === '.svg' ? 'image/svg+xml' : 'text/html';
      res.writeHead(200, { 'content-type': `${tipo}; charset=utf-8` });
      return res.end(fs.readFileSync(f));
    }
    res.writeHead(404); return res.end('no');
  });
  return levantarServidor(srv, 0);
}

// Corre DENTRO de la página. Sin acentos graves ni `${` (va en una función nueva).
const MEDIR = new Function(`
  const medirUno = (s) => {
    const r = s.getBoundingClientRect();
    const necesita = (soloElegida) => {
      const c = s.cloneNode(true);
      if (soloElegida) Array.from(c.options).forEach((o, i) => { if (i !== s.selectedIndex) o.remove(); });
      c.removeAttribute('data-col'); c.removeAttribute('id');
      c.style.cssText = 'position:absolute;visibility:hidden;left:0;top:0;width:auto;min-width:0;max-width:none';
      s.parentNode.appendChild(c);
      const w = c.getBoundingClientRect().width;
      c.remove();
      return w;
    };
    const cs = getComputedStyle(s);
    const span = document.createElement('span');
    span.textContent = s.options[s.selectedIndex].text;
    span.style.cssText = 'position:absolute;visibility:hidden;white-space:pre;font:' + cs.font + ';letter-spacing:' + cs.letterSpacing;
    document.body.appendChild(span);
    const texto = span.getBoundingClientRect().width;
    span.remove();
    const contenido = s.clientWidth - parseFloat(cs.paddingLeft) - parseFloat(cs.paddingRight);
    return {
      col: s.getAttribute('data-col'), sembrado: s.hasAttribute('data-sembrado'),
      cabecera: (s.closest('table').querySelector('th[data-th-col="' + s.getAttribute('data-col') + '"] .imp-cabecera-original') || {}).textContent || '',
      rotulo: s.options[s.selectedIndex].text,
      ancho: Math.round(r.width * 10) / 10,
      necesitaElegida: Math.round(necesita(true) * 10) / 10,
      necesitaTodas: Math.round(necesita(false) * 10) / 10,
      texto: Math.round(texto * 10) / 10, contenido: Math.round(contenido * 10) / 10,
    };
  };
  const html = document.documentElement, body = document.body;
  const antes = [html.style.overflowX, body.style.overflowX];
  html.style.overflowX = 'visible'; body.style.overflowX = 'visible';
  const pagina = { scrollWidth: html.scrollWidth, clientWidth: html.clientWidth };
  html.style.overflowX = antes[0]; body.style.overflowX = antes[1];
  const caja = document.querySelector('.imp-tabla-scroll');
  return {
    ventana: window.innerWidth, pagina,
    caja: caja ? { clientWidth: caja.clientWidth, scrollWidth: caja.scrollWidth } : null,
    selects: Array.from(document.querySelectorAll('select.imp-rol')).map(medirUno),
  };
`);

const SEMBRAR = new Function('col', `
  const s = document.querySelector('select.imp-rol[data-col="' + col + '"]');
  const g = s.cloneNode(true);
  g.selectedIndex = s.selectedIndex;
  g.setAttribute('data-sembrado', '');
  g.style.cssText = 'width:60px;min-width:0';
  s.parentNode.appendChild(g);
  g.selectedIndex = s.selectedIndex;
`);

const recortada = (x, cuanto) => x.ancho + 0.5 < cuanto;

/** ① y ② y la página, sobre una medida. Devuelve { hallazgos, ciegos }. */
export function juzgar(etiqueta, m) {
  const hallazgos = [];
  const ciegos = [];
  const reales = m.selects.filter((x) => !x.sembrado);
  if (!reales.length) ciegos.push(`${etiqueta} → 0 desplegables .imp-rol: no hay vista previa que medir`);
  for (const x of reales) {
    if (recortada(x, x.necesitaElegida)) hallazgos.push(`${etiqueta} → ① col ${x.col} «${x.cabecera}»: «${x.rotulo}» pide ${x.necesitaElegida} px y el desplegable mide ${x.ancho} px`);
    else if (x.texto > x.contenido + 0.5) ciegos.push(`${etiqueta} → col ${x.col}: la copia dice que cabe (${x.ancho} ≥ ${x.necesitaElegida}) y el texto (${x.texto}) no cabe en su caja de contenido (${x.contenido}): las dos sondas discrepan`);
    if (recortada(x, x.necesitaTodas)) hallazgos.push(`${etiqueta} → ② col ${x.col} «${x.cabecera}»: su opción más ancha pide ${x.necesitaTodas} px y el desplegable mide ${x.ancho} px`);
  }
  if (m.pagina.scrollWidth > m.pagina.clientWidth) hallazgos.push(`${etiqueta} → la página desborda: ${m.pagina.scrollWidth} > ${m.pagina.clientWidth}`);
  return { hallazgos, ciegos };
}

const ejecutado = process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url);
if (ejecutado) {
  if (DIR_CAPTURAS) fs.mkdirSync(DIR_CAPTURAS, { recursive: true });
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'scrum2110-'));
  const rutas = {};
  for (const [k, v] of Object.entries(FICHEROS)) { rutas[k] = path.join(tmp, `${k}.xlsx`); fs.writeFileSync(rutas[k], await xlsxDe({ nombre: 'Tarifa QA', filas: v })); }
  const PUERTO = await arrancarServidor(); // levantarServidor devuelve el puerto real
  const hallazgos = [];
  const ciegos = [];
  const letras = new Set();
  let navegador;
  try {
    navegador = await lanzarNavegador(puppeteer, { headless: 'new', args: ['--disable-dev-shm-usage'] });
    for (const caso of CASOS) {
      const fichero = caso.id;
      for (const ancho of [390, 1280]) {
        const etiqueta = `${fichero} @${ancho}`;
        const errores = [];
        const pag = await navegador.newPage();
        pag.on('pageerror', (e) => errores.push(String(e.message || e)));
        await pag.setBypassServiceWorker(true);
        await pag.setViewport(ANCHOS[ancho]);
        await pag.goto(`http://127.0.0.1:${PUERTO}/dashboard/index.html#${caso.abrir === 'productos' ? 'products' : 'customers'}`, { waitUntil: 'networkidle0' });
        const hay = await pag.waitForFunction(() => typeof window.abrirImportadorCatalogo === 'function' && typeof window.abrirImportadorVistaPrevia === 'function', { timeout: 10000 }).then(() => true, () => false);
        if (!hay) { ciegos.push(`${etiqueta} → no cargaron los importadores (window.abrirImportadorCatalogo / abrirImportadorVistaPrevia)`); await pag.close(); continue; }
        await pag.evaluate((cual) => (cual === 'productos' ? window.abrirImportadorCatalogo('productos') : window.abrirImportadorVistaPrevia()), caso.abrir);
        const input = await pag.waitForSelector('#imp-fichero', { timeout: 5000 }).catch(() => null);
        if (!input) { ciegos.push(`${etiqueta} → no se abrió el importador`); await pag.close(); continue; }
        await input.uploadFile(rutas[fichero]);
        const pintada = await pag.waitForSelector('select.imp-rol', { timeout: 10000 }).then(() => true, () => false);
        if (!pintada) { ciegos.push(`${etiqueta} → la vista previa no pintó desplegables`); await pag.close(); continue; }
        const fuente = await esperarFuentes(pag);
        // La apertura del modal anima: se espera a que acaben las animaciones FINITAS (una captura a mitad deja ver el fondo).
        await pag.evaluate(() => Promise.all(document.getAnimations()
          .filter((a) => a.effect && a.effect.getComputedTiming().endTime !== Infinity)
          .map((a) => a.finished.catch(() => null))));
        letras.add(decirFuente(fuente));
        const sinLetra = cegueraDeLaFuente(fuente, 'el importador');
        if (sinLetra) ciegos.push(`${etiqueta} → ${sinLetra}`);
        const m = await pag.evaluate(MEDIR);
        const deBaja = m.selects.find((x) => x.rotulo === 'De baja (“Sí” = no activo)');
        if (caso.deBaja && !deBaja) ciegos.push(`${etiqueta} → ninguna columna tiene elegida «De baja (“Sí” = no activo)»: el fichero no reproduce el caso`);
        console.log(`\n${etiqueta} · ventana ${m.ventana} · página ${m.pagina.scrollWidth}/${m.pagina.clientWidth} · caja de la tabla ${m.caja ? m.caja.scrollWidth + '/' + m.caja.clientWidth : '—'}`);
        for (const x of m.selects) {
          console.log(`  col ${x.col} «${x.cabecera}» · elegida «${x.rotulo}» · mide ${x.ancho} · pide ${x.necesitaElegida} (la más ancha ${x.necesitaTodas}) · texto ${x.texto} en caja ${x.contenido}`
            + `${recortada(x, x.necesitaElegida) ? '  ← RECORTADA' : ''}`);
        }
        const j = juzgar(etiqueta, m);
        hallazgos.push(...j.hallazgos);
        ciegos.push(...j.ciegos);
        if (errores.length) ciegos.push(`${etiqueta} → errores en la página: ${errores.join(' | ')}`);

        if (DIR_CAPTURAS) {
          await pag.evaluate((col) => {
            const s = document.querySelector('select.imp-rol[data-col="' + col + '"]');
            s.scrollIntoView({ block: 'center', inline: 'center' });
          }, deBaja ? deBaja.col : '0');
          const ruta = path.join(DIR_CAPTURAS, `${PREFIJO}-${fichero}-${ancho}.png`);
          await pag.screenshot({ path: ruta });
          console.log(`  captura: ${ruta}`);
        }

        // CONTROL POSITIVO: un gemelo forzado a 60 px tiene que salir recortado en ①.
        {
          await pag.evaluate(SEMBRAR, deBaja ? deBaja.col : '0');
          const ms = await pag.evaluate(MEDIR);
          const g = ms.selects.find((x) => x.sembrado);
          if (!g || !recortada(g, g.necesitaElegida)) ciegos.push(`${etiqueta} → CONTROL: el gemelo de 60 px no sale recortado (${g ? g.ancho + ' vs ' + g.necesitaElegida : 'no está'}): ① está ciego`);
          else console.log(`  control sembrado: gemelo de ${g.ancho} px, pide ${g.necesitaElegida} → lo ve recortado ✔`);
        }
        await pag.close();
      }
    }
  } finally {
    if (navegador) await navegador.close().catch(() => {});
    fs.rmSync(tmp, { recursive: true, force: true });
  }
  console.log(`\nPOBLACIÓN: ${CASOS.length} ficheros × 2 anchos · peticiones a analizar ${peticionesAnalizar.length} · ${[...letras].join(' / ')}`);
  if (hallazgos.length) { console.log(`\nHALLAZGOS (${hallazgos.length}):`); hallazgos.forEach((h) => console.log('  ' + h)); }
  if (ciegos.length) { console.log(`\nNO SUPE MEDIR (${ciegos.length}):`); ciegos.forEach((c) => console.log('  ' + c)); }
  const salida = hallazgos.length ? 1 : ciegos.length ? 2 : 0;
  console.log(`\nVEREDICTO: ${salida === 0 ? 'de acuerdo' : salida === 1 ? 'HALLAZGO' : 'NO SUPE MEDIR'} (salida ${salida})`);
  process.exit(salida);
}
