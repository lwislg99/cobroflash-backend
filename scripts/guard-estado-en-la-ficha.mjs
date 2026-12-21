#!/usr/bin/env node
// scripts/guard-estado-en-la-ficha.mjs — SCRUM-2125b (S2)
//
// LAS TABLAS DE PRESUPUESTOS Y DE FACTURAS DE LA FICHA DEL CLIENTE, EN NAVEGADOR.
//
// ── EL DEFECTO (QA en yaqu.app del 21-dic-2026, a 390) ───────────────────────────────────────
// Al leer el rótulo oficial, la píldora «PENDIENTE DE APROBACIÓN» se cortaba en el borde y «Ver →»
// quedaba fuera de la vista: la celda no parte (`.table td { white-space: nowrap }` en el móvil) y la
// tabla no baja de 520 px (`.table-scroll .table`). La página no desborda: lo esconde la caja.
//
// ── QUÉ EXIGE, en cada pestaña y a cada ancho ────────────────────────────────────────────────
//   ① la tabla no desborda su caja; ② la página no desborda;
//   ③ la píldora y los botones de cada fila acaban dentro de la caja Y de la ventana.
// Los rótulos se LEEN de la pantalla para imprimirlos; no se copian aquí.
//
// CONTROL POSITIVO SEMBRADO: después de medir, se obliga a los rótulos a no partir y a medir 600 px;
// si ① y ③ no lo ven, sale 2. Salidas: 0 de acuerdo, 1 hallazgo, 2 no supe medir.
// Fuera de `npm test`: el ancho de una celda sólo existe con el CSS resuelto. Corre por `guards:visuales`.
import fs from 'node:fs';
import path from 'node:path';
import http from 'node:http';
import { fileURLToPath } from 'node:url';
import puppeteer from 'puppeteer-core';
import { veredictoDe, recorrerCasos } from './_hallazgos-y-ciegos.mjs';
import { lanzarNavegador } from './_navegador.mjs';
import { telefonoDePrueba } from './_telefonos-prueba.mjs';
import { levantarServidor } from './_servidor.mjs';
import { TIPOS_DE_FUENTE, esperarFuentes, cegueraDeLaFuente, decirFuente } from './_hojas-del-panel.mjs';

const RAIZ = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const CAPTURAS = process.env.ESTADO_FICHA_CAPTURAS || '';
const CLIENTE = 83; // el mismo número va LITERAL en el `goto`: el censo de SCRUM-548 lee de ahí la página

const ME = { id: 1, email: 'demo@yaqu.app', name: 'QA 2125', plan: 'pro', role: 'admin', onboardingCompleted: true, subscriptionStatus: 'active', voiceEnabled: false };

// Un documento por estado, con importe de cuatro cifras (AB6) y número de dos.
const ESTADOS = {
  quotes: ['pending_approval', 'draft', 'sent', 'accepted', 'rejected', 'expired', 'paid'],
  invoices: ['pending', 'paid', 'annulled', 'expired'],
};
const DETALLE = {
  customer: { id: CLIENTE, name: 'Ana Inventada', phone: telefonoDePrueba(5), email: 'ana@example.com', tags: null, notes: null, createdAt: '2026-01-01T00:00:00Z' },
  quotes: ESTADOS.quotes.map((status, i) => ({ id: 20 + i, quoteNumber: 20 + i, status, total: '9999.99', currency: 'EUR', createdAt: '2026-12-21T10:00:00Z' })),
  invoices: ESTADOS.invoices.map((status, i) => ({ id: 40 + i, number: `2026-00${i + 1}`, status, total: '9999.99', currency: 'EUR', pdfUrl: '/x.pdf', createdAt: '2026-12-21T10:00:00Z' })),
  events: [],
  stats: { totalQuotes: 7, acceptedQuotes: 1, totalBilled: 0, totalPaid: 0, profit: 0 },
};

const VENTANAS = { 390: { width: 390, height: 844, isMobile: true, hasTouch: true }, 1280: { width: 1280, height: 800 } };
const CASOS = [
  { pestana: 'quotes', ancho: 390 },
  { pestana: 'quotes', ancho: 1280 },
  { pestana: 'invoices', ancho: 390 },
  { pestana: 'invoices', ancho: 1280 },
];
const nombre = (c) => `${c.pestana} · ${c.ancho}`;

function arrancarServidor() {
  const json = (res, o) => { res.writeHead(200, { 'content-type': 'application/json' }); res.end(JSON.stringify(o)); };
  const srv = http.createServer((req, res) => {
    const u = req.url.split('?')[0];
    if (u === '/admin/me') return json(res, ME);
    if (u === '/admin/merchant') return json(res, { id: 1, name: 'QA 2125', defaultCurrency: 'EUR' });
    if (u === `/admin/customers/${CLIENTE}/detail`) return json(res, DETALLE);
    if (u.endsWith('/historial')) return json(res, { trabajos: [], hayMas: false });
    if (u === '/admin/customers') return json(res, []);
    if (u.startsWith('/admin/')) return json(res, { items: [], rows: [], data: [], mensajes: [] });
    const f = path.join(RAIZ, 'public', u.replace(/^\//, ''));
    if (!fs.existsSync(f) || !fs.statSync(f).isFile()) { res.writeHead(404); return res.end('no'); }
    const ext = path.extname(f);
    const tipo = TIPOS_DE_FUENTE[ext] || `${{ '.css': 'text/css', '.js': 'application/javascript' }[ext] || 'text/html'}; charset=utf-8`;
    res.writeHead(200, { 'content-type': tipo });
    res.end(fs.readFileSync(f));
  });
  return levantarServidor(srv, 0).then((puerto) => ({ srv, puerto }));
}

// Corre DENTRO de la página. El panel lleva `overflow-x: clip` en html y body: se quita un instante.
const MEDIR = new Function(`
  const pildora = document.querySelector('.data-card .table .status-pill');
  if (!pildora) return null;
  const tabla = pildora.closest('table'), caja = tabla.closest('.table-scroll');
  const html = document.documentElement, body = document.body, antes = [html.style.overflowX, body.style.overflowX];
  html.style.overflowX = 'visible'; body.style.overflowX = 'visible';
  const pagina = { scrollWidth: html.scrollWidth, clientWidth: html.clientWidth };
  html.style.overflowX = antes[0]; body.style.overflowX = antes[1];
  const cosas = [...tabla.querySelectorAll('tbody tr')].map((tr) => [...tr.querySelectorAll('.status-pill, button, a')].map((e) => {
    const r = e.getBoundingClientRect();
    return { texto: e.textContent.trim(), izquierda: Math.round(r.left), derecha: Math.ceil(r.right), alto: Math.round(r.height) };
  }));
  // La tabla es su propio carril en el movil (display:block): cuenta el mayor de los dos desbordes.
  return {
    ventana: innerWidth, pagina, filas: cosas,
    caja: { derecha: Math.floor(caja.getBoundingClientRect().left + caja.clientWidth), sobra: Math.max(caja.scrollWidth - caja.clientWidth, tabla.scrollWidth - tabla.clientWidth) },
    columnas: [...tabla.querySelectorAll('thead th')].map((th) => (th.textContent.trim() || '·') + ' ' + Math.round(th.getBoundingClientRect().width)),
  };
`);

/** ①-③ sobre una medida. Apunta en la lista que recibe (SCRUM-1392 ④) y devuelve `suyas`. */
export function juzgar(caso, m, suyas) {
  const h = suyas.hallazgos;
  if (m.caja.sobra > 0) h.push(`${caso} → ① la tabla desborda su caja en ${m.caja.sobra} px`);
  if (m.pagina.scrollWidth > m.pagina.clientWidth) h.push(`${caso} → ② la página desborda: ${m.pagina.scrollWidth} > ${m.pagina.clientWidth}`);
  const tope = Math.min(m.ventana, m.caja.derecha);
  m.filas.forEach((fila, i) => fila.forEach((x) => {
    if (x.derecha > tope) h.push(`${caso} → ③ «${x.texto}» de la fila ${i + 1} acaba en x=${x.derecha}, fuera de la vista (tope ${tope})`);
  }));
  return suyas;
}

const ejecutado = process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url);
if (ejecutado) {
  const lineas = [];
  const letras = new Set();
  const { srv, puerto } = await arrancarServidor();
  let navegador;
  let r;
  let control = 'NO CORRIÓ';
  try {
    navegador = await lanzarNavegador(puppeteer, { headless: 'new', args: ['--disable-dev-shm-usage'] });
    r = await recorrerCasos(CASOS, async (caso, suyas) => {
      const pag = await navegador.newPage();
      try {
        pag.on('pageerror', (e) => suyas.hallazgos.push(`${nombre(caso)} → error de página: ${e.message || e}`));
        await pag.setBypassServiceWorker(true);
        await pag.setViewport(VENTANAS[caso.ancho]);
        await pag.goto(`http://127.0.0.1:${puerto}/dashboard/index.html#customer-360/83`, { waitUntil: 'networkidle0' });
        const fuente = await esperarFuentes(pag);
        letras.add(decirFuente(fuente));
        const sinLetra = cegueraDeLaFuente(fuente, nombre(caso)) || (fuente.cargadas > 0 ? null : `sin letra web en ${nombre(caso)}`);
        if (sinLetra) { suyas.ciegos.push(sinLetra); return suyas; }
        const boton = await pag.waitForSelector(`button[data-key="${caso.pestana}"]`, { timeout: 10000 }).catch(() => null);
        if (!boton) { suyas.ciegos.push(`${nombre(caso)} → la ficha no pintó su pestaña`); return suyas; }
        await boton.evaluate((b) => b.click());
        await pag.waitForNetworkIdle({ idleTime: 150 });
        const m = await pag.evaluate(MEDIR);
        // SUELO: una fila por documento servido, cada una con su píldora y su botón.
        const servidas = ESTADOS[caso.pestana].length;
        if (!m || m.filas.length !== servidas || m.filas.some((f) => f.length < 2)) {
          suyas.ciegos.push(`${nombre(caso)} → esperaba ${servidas} filas con píldora y botón y hay ${m ? m.filas.length : 0}`);
          return suyas;
        }
        lineas.push(`  ${nombre(caso).padEnd(16)} tope x=${Math.min(m.ventana, m.caja.derecha)} · sobra ${m.caja.sobra} · ${m.columnas.join(' | ')}\n`
          + m.filas.map((f) => '      ' + f.map((x) => `«${x.texto}» ${x.izquierda}-${x.derecha} (alto ${x.alto})`).join(' · ')).join('\n'));
        if (CAPTURAS) {
          await pag.evaluate(() => document.querySelector('.data-card .table .status-pill').closest('table').scrollIntoView({ block: 'start', behavior: 'instant' }));
          await pag.screenshot({ path: path.join(CAPTURAS, `estado-ficha-${caso.pestana}-${caso.ancho}.png`) });
        }
        juzgar(nombre(caso), m, suyas);
        if (caso === CASOS[0]) {
          await pag.addStyleTag({ content: '.data-card .table .status-pill { white-space: nowrap !important; min-width: 600px !important; }' });
          const visto = juzgar('siembra', await pag.evaluate(MEDIR), { hallazgos: [], ciegos: [] }).hallazgos;
          const ve = visto.some((x) => x.includes('①')) && visto.some((x) => x.includes('③'));
          control = ve ? 'lo vio' : 'NO LO VIO';
        }
        return suyas;
      } finally { await pag.close(); }
    }, nombre);
  } finally {
    if (navegador) await navegador.close();
    srv.close();
  }
  if (control !== 'lo vio') r.ciegos.push(`control positivo sembrado: ${control}`);

  console.log(`\n  SCRUM-2125 · EL ESTADO EN LA FICHA DEL CLIENTE, EN NAVEGADOR (${CASOS.length} casos: ${CASOS.map(nombre).join(', ')})`);
  for (const l of lineas) console.log(l);
  console.log(`  LETRA: ${[...letras].join(' | ')}\n  control positivo sembrado: ${control}`);
  if (r.ciegos.length) console.error('\n  🔴 NO SUPE MEDIR:\n     · ' + r.ciegos.join('\n     · '));
  if (r.hallazgos.length) console.error(`\n  🔴 ${r.hallazgos.length} HALLAZGO(S):\n     · ` + r.hallazgos.join('\n     · '));
  const v = veredictoDe(r);
  if (v.codigo !== 0) {
    console.error('\n  ' + v.linea + '\n');
    process.exit(v.codigo);
  }
  console.log('\n  ✔ el estado y «Ver» de cada fila caben en la vista.\n');
}
