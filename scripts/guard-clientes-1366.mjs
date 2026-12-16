#!/usr/bin/env node
// scripts/guard-clientes-1366.mjs — SCRUM-2030 (J2, equipo de Javier)
//
// LA LISTA DE CLIENTES EN NAVEGADOR, A 1366 px: una nota larga no puede cambiar la tabla.
//
// ── EL DEFECTO (hallazgo de la S6, 11-dic-2026, yaqu.app a 1366×860) ─────────────────────────
// La fila del cliente mide 171 px y «Portal» e «Historial» quedan fuera de la caja que scrollea.
// Causa MEDIDA por este guard (c.23650): Chrome sí respeta el `max-width:220px` del `<td>` de notas
// (220 con nota, 71 sin nota) y SIN notas la tabla sigue en 1101 > 1068. Lo que no cabe es la suma
// de los anchos mínimos que no parten (cabeceras de una línea, acciones 257, nota 220), y Nombre y
// Email se parten letra a letra por la regla global `.table td { word-break: break-word }`.
//
// ── QUÉ EXIGE, DERIVADO DE LA PROPIA PANTALLA (sin un número fijo) ────────────────────────────
// Cada ancho se pinta DOS veces con los mismos clientes: con sus notas y con las notas vacías.
//   ① la fila del cliente con nota mide lo MISMO con la nota que sin ella (la nota no parte nada);
//   ② la tabla no desborda su caja (`scrollWidth <= clientWidth` de `.table-scroll`);
//   ③ los botones de cada fila caben en la caja Y en la ventana (su borde derecho);
//   ④ a 390 (tarjetas) la página no desborda en horizontal y la tarjeta con nota mide lo mismo.
// Los rótulos de los botones se LEEN de la pantalla para imprimirlos; no se copian aquí.
//
// ── CONTROL POSITIVO SEMBRADO ────────────────────────────────────────────────────────────────
// Después de medir, en páginas propias: «ancho» mete en la fila un bloque de 3000 px sin partir
// (tiene que ver ② y ③) y «alto» mete en la fila con nota un bloque de 300 px de alto (tiene que
// ver ①). Si un detector no ve lo suyo, sale 2 (no supe medir), nunca verde.
//
// Patrón: scripts/guard-ficha-de-factura.mjs (SCRUM-1787g): panel real servido por un servidor
// propio, datos de EJEMPLO, service worker desactivado, Edge/Chrome por puppeteer-core.
// Fuera de `npm test`. Registrado como `guard:clientes-1366` en `package.json`, así que corre en CI
// por `guards:visuales` (SCRUM-2030 paso 3, S2, 16-dic-2026), con la cura ya en main: el CSS de S2
// (#3717) y las dos líneas de J2 en customersView.js (#3721). El ANTES, en
// docs/master/evidencias/SCRUM-2030/antes.txt. Salidas: 0 de acuerdo, 1 hallazgo, 2 no supe medir.
import fs from 'node:fs';
import path from 'node:path';
import http from 'node:http';
import { fileURLToPath } from 'node:url';
import puppeteer from 'puppeteer-core';
import { veredictoDe, recorrerCasos } from './_hallazgos-y-ciegos.mjs';
import { lanzarNavegador } from './_navegador.mjs';
import { telefonoDePrueba } from './_telefonos-prueba.mjs';
import { levantarServidor } from './_servidor.mjs';
import { hojasDelPanel, TIPOS_DE_FUENTE, esperarFuentes, cegueraDeLaFuente, decirFuente } from './_hojas-del-panel.mjs';

export const SALIDA_HALLAZGO = 1;
export const SALIDA_NO_SUPE_MEDIR = 2;

const RAIZ = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
let PUERTO = Number(process.env.CLIENTES_1366_PUERTO || 0);

const MOVIL = { width: 390, height: 844, isMobile: true, hasTouch: true };
const ESCRITORIO = { width: 1366, height: 860 };

const ME = {
  id: 1, email: 'demo@yaqu.app', name: 'QA 2030', plan: 'pro', role: 'admin',
  onboardingCompleted: true, subscriptionStatus: 'active', voiceEnabled: false,
};

/** La nota larga: 300 caracteres de frases normales (es lo que el profesional escribe). */
export const NOTA_LARGA = ('Llamar antes de ir, el portal no tiene timbre y la escalera es estrecha. '
  + 'Prefiere por la tarde. Tiene perro. La caldera es antigua y el contador está en el patio. ').repeat(3).slice(0, 300).trim();

/** Cinco clientes de EJEMPLO: el primero, con nombre y correo largos como los del hallazgo y la nota larga. */
export function clientesDeEjemplo(conNotas) {
  const base = [
    { id: 5, numero: 5, name: 'Ana Inventada S6 (PRUEBAS QA, no es real)', email: 'cliente-s6@example.com', mobile: telefonoDePrueba(5), notes: NOTA_LARGA },
    { id: 4, numero: 4, name: 'Bruno Ejemplo', email: 'bruno@example.com', mobile: telefonoDePrueba(4), notes: '' },
    { id: 3, numero: 3, name: 'Carla Muestra', email: 'carla@example.com', phone: telefonoDePrueba(3), notes: '' },
    { id: 2, numero: 2, name: 'David Prueba', email: '', mobile: telefonoDePrueba(2), notes: '' },
    { id: 1, numero: 1, name: 'Elena Demo', email: 'elena@example.com', mobile: null, notes: '' },
  ];
  return base.map((c) => ({ phone: null, mobile: null, tags: null, createdAt: '2026-12-11T08:10:00Z', ...c, notes: conNotas ? c.notes : '' }));
}

const CASOS = [{ ancho: 'escritorio' }, { ancho: 'movil' }];
let conNotasAhora = true;
const erroresEnControl = [];

function arrancarServidor() {
  const json = (res, o) => { res.writeHead(200, { 'content-type': 'application/json' }); res.end(JSON.stringify(o)); };
  const srv = http.createServer((req, res) => {
    const u = req.url.split('?')[0];
    if (u === '/admin/me') return json(res, ME);
    if (u === '/admin/merchant') return json(res, { id: 1, name: 'QA 2030', defaultCurrency: 'EUR' });
    if (u === '/admin/customers') return json(res, clientesDeEjemplo(conNotasAhora));
    if (u.startsWith('/admin/customers')) return json(res, []);
    if (u.startsWith('/admin/')) return json(res, { items: [], rows: [], data: [] });
    const f = path.join(RAIZ, 'public', u.replace(/^\//, ''));
    if (fs.existsSync(f) && fs.statSync(f).isFile()) {
      const ext = path.extname(f);
      if (TIPOS_DE_FUENTE[ext]) { res.writeHead(200, { 'content-type': TIPOS_DE_FUENTE[ext] }); return res.end(fs.readFileSync(f)); }
      const tipo = ext === '.css' ? 'text/css' : ext === '.js' ? 'application/javascript' : 'text/html';
      res.writeHead(200, { 'content-type': `${tipo}; charset=utf-8` });
      return res.end(fs.readFileSync(f));
    }
    res.writeHead(404); res.end('no');
  });
  return levantarServidor(srv, PUERTO).then((p) => { PUERTO = p; return srv; });
}

// Corre DENTRO de la página. La fila del cliente con nota es la del id 5 (la primera que pinta
// con ese número); se busca por el `#5` de su celda de número, que sale del dato servido.
const MEDIR = new Function(`
  const caja = document.querySelector('.table-scroll');
  const tabla = caja && caja.querySelector('table');
  if (!tabla) return { sinTabla: true };
  const filas = [...tabla.querySelectorAll('tbody tr')].filter((tr) => tr.querySelector('td.cell-actions'));
  const r = (el) => el.getBoundingClientRect();
  const html = document.documentElement, body = document.body;
  const antes = [html.style.overflowX, body.style.overflowX];
  html.style.overflowX = 'visible'; body.style.overflowX = 'visible';
  const pagina = { scrollWidth: html.scrollWidth, clientWidth: html.clientWidth };
  html.style.overflowX = antes[0]; body.style.overflowX = antes[1];
  const cajaR = r(caja);
  return {
    ventana: window.innerWidth,
    pagina,
    caja: { clientWidth: caja.clientWidth, scrollWidth: caja.scrollWidth, derecha: Math.round(cajaR.left + caja.clientWidth) },
    tabla: Math.round(r(tabla).width),
    columnas: [...tabla.querySelectorAll('thead th')].map((th) => (th.textContent.trim() || '·') + ' ' + Math.round(r(th).width)),
    filas: filas.map((tr) => ({
      numero: ([...tr.cells].map((td) => td.textContent.trim()).find((t) => /^#\\d+$/.test(t)) || '').slice(1) || null,
      alto: Math.round(r(tr).height),
      botones: [...tr.querySelectorAll('td.cell-actions button, td.cell-actions a')]
        .filter((b) => r(b).width > 0)
        .map((b) => ({ texto: b.textContent.trim(), izquierda: Math.round(r(b).left), derecha: Math.round(r(b).right) })),
    })),
  };
`);

const SEMBRAR = new Function('cual', `
  const fila = [...document.querySelectorAll('.table-scroll tbody tr')].find((tr) => [...tr.cells].some((td) => td.textContent.trim() === '#5'));
  const b = document.createElement('div');
  if (cual === 'ancho') { b.style.cssText = 'width:3000px;height:1px'; fila.querySelector('td').appendChild(b); }
  if (cual === 'alto') { b.style.cssText = 'height:300px'; fila.querySelector('td').appendChild(b); }
`);

/**
 * ①-④ sobre una medida con notas (`m`) y su gemela sin notas (`sin`). Apunta en `suyas.hallazgos`,
 * la lista que entrega `recorrerCasos` (SCRUM-1392 ④: una lista nacida aquí se perdería si el caso
 * lanza después), y devuelve `suyas`.
 */
export function juzgar(ancho, m, sin, suyas) {
  const h = suyas.hallazgos;
  const f5 = m.filas.find((f) => f.numero === '5');
  const s5 = sin.filas.find((f) => f.numero === '5');
  if (!f5 || !s5) { h.push(`${ancho} → no encuentro la fila del cliente #5 (con nota: ${!!f5}, sin nota: ${!!s5})`); return suyas; }
  if (f5.alto !== s5.alto) h.push(`${ancho} → ① la fila del cliente con nota mide ${f5.alto} px y sin la nota ${s5.alto} px: la nota cambia la tabla`);
  if (m.caja.scrollWidth > m.caja.clientWidth) h.push(`${ancho} → ② la tabla desborda su caja: scrollWidth ${m.caja.scrollWidth} > clientWidth ${m.caja.clientWidth}`);
  if (m.pagina.scrollWidth > m.pagina.clientWidth) h.push(`${ancho} → la página desborda: ${m.pagina.scrollWidth} > ${m.pagina.clientWidth}`);
  const tope = Math.min(m.ventana, m.caja.derecha);
  for (const f of m.filas) for (const b of f.botones) {
    if (b.derecha > tope) h.push(`${ancho} → ③ «${b.texto}» de la fila #${f.numero} acaba en x=${b.derecha}, fuera de la caja o la ventana (tope ${tope})`);
  }
  return suyas;
}

export function juzgarSiembra(cual, hallazgos) {
  const ve = cual === 'ancho' ? hallazgos.some((x) => x.includes('②')) && hallazgos.some((x) => x.includes('③'))
    : hallazgos.some((x) => x.includes('①'));
  return ve ? [] : [`CONTROL «${cual}»: el detector no vio lo sembrado`];
}

function linea(ancho, etiqueta, m) {
  if (m.sinTabla) return `  ${ancho} · ${etiqueta}: SIN TABLA`;
  const f5 = m.filas.find((f) => f.numero === '5');
  const otra = m.filas.find((f) => f.numero !== '5');
  const bot = f5 ? f5.botones.map((b) => `«${b.texto}» x=${b.izquierda}-${b.derecha}`).join(' · ') : '—';
  return `  ${ancho.padEnd(10)} · ${etiqueta.padEnd(9)} · fila #5 ${f5 ? f5.alto : '—'} px · fila #${otra ? otra.numero : '—'} ${otra ? otra.alto : '—'} px`
    + ` · tabla ${m.tabla} px · caja scrollWidth ${m.caja.scrollWidth} / clientWidth ${m.caja.clientWidth} (derecha x=${m.caja.derecha})`
    + ` · página ${m.pagina.scrollWidth}/${m.pagina.clientWidth} · ventana ${m.ventana} · botones #5: ${bot}`
    + `\n  ${''.padEnd(10)}   columnas: ${m.columnas.join(' | ')}`;
}

const ejecutado = process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url);
if (ejecutado) {
  const lineas = [];
  const controles = [];
  const letras = new Set();
  const hojasQueFaltan = hojasDelPanel(path.join(RAIZ, 'public')).filter((h) => !fs.existsSync(path.join(RAIZ, 'public', h)));
  const srv = await arrancarServidor();
  let navegador;
  let r;
  let gemelaEscritorio = null;
  try {
    navegador = await lanzarNavegador(puppeteer, { headless: 'new', args: ['--disable-dev-shm-usage'] });
    const abrir = async (ancho, conNotas, alError) => {
      conNotasAhora = conNotas;
      const pag = await navegador.newPage();
      pag.on('pageerror', (e) => alError(String(e.message || e)));
      await pag.setBypassServiceWorker(true);
      await pag.setViewport(ancho === 'movil' ? MOVIL : ESCRITORIO);
      await pag.goto(`http://127.0.0.1:${PUERTO}/dashboard/index.html#customers`, { waitUntil: 'networkidle0' });
      const pintada = await pag.waitForSelector('.table-scroll td.cell-actions', { timeout: 10000 }).then(() => true, () => false);
      const fuente = await esperarFuentes(pag);
      letras.add(decirFuente(fuente));
      const sinLetra = cegueraDeLaFuente(fuente, 'la lista de clientes')
        || (fuente.cargadas > 0 ? null : `🔴 SIN LETRA WEB en la lista de clientes: ${fuente.declaradas} caras declaradas y 0 cargadas.`);
      return { pag, pintada, sinLetra };
    };
    const medir = async (ancho, conNotas, alError) => {
      const { pag, pintada, sinLetra } = await abrir(ancho, conNotas, alError);
      try {
        if (sinLetra) return { ciego: sinLetra };
        if (!pintada) return { ciego: 'la lista no pintó (los errores de página, si los hubo, van como hallazgos)' };
        const m = await pag.evaluate(MEDIR);
        return m.sinTabla ? { ciego: 'no hay `.table-scroll table`' } : { m };
      } finally { await pag.close(); }
    };
    r = await recorrerCasos(CASOS, async (caso, suyas) => {
      const con = await medir(caso.ancho, true, (e) => suyas.hallazgos.push(`${caso.ancho} → error de página: ${e}`));
      const sin = await medir(caso.ancho, false, (e) => suyas.hallazgos.push(`${caso.ancho} → error de página: ${e}`));
      if (con.ciego || sin.ciego) { suyas.ciegos.push(`${caso.ancho} → ${con.ciego || sin.ciego}`); return suyas; }
      lineas.push(linea(caso.ancho, 'con nota', con.m), linea(caso.ancho, 'sin nota', sin.m));
      if (caso.ancho === 'escritorio') gemelaEscritorio = sin.m;
      return juzgar(caso.ancho, con.m, sin.m, suyas);
    }, (c) => c.ancho);
    // Control positivo, FUERA del recorrido (patrón de 1787g), en páginas propias y después de
    // medir, contra la gemela sin notas del escritorio. Sin gemela no corre: `controles` se queda
    // corto y eso sale CIEGO más abajo.
    for (const cual of gemelaEscritorio ? ['ancho', 'alto'] : []) {
      const { pag, pintada, sinLetra } = await abrir('escritorio', true, (e) => erroresEnControl.push(`CONTROL «${cual}»: ${e}`));
      try {
        if (!pintada || sinLetra) { r.ciegos.push(`CONTROL «${cual}»: ${sinLetra || 'la lista no pintó'}`); continue; }
        await pag.evaluate(SEMBRAR, cual);
        const sembrada = await pag.evaluate(MEDIR);
        const c = juzgarSiembra(cual, juzgar('siembra', sembrada, gemelaEscritorio, { hallazgos: [], ciegos: [] }).hallazgos);
        controles.push(`${cual}: ${c.length ? 'NO LO VIO' : 'lo vio'}`);
        r.ciegos.push(...c);
      } finally { await pag.close(); }
    }
  } finally {
    if (navegador) await navegador.close();
    srv.close();
  }

  console.log('');
  console.log('  SCRUM-2030 · LA LISTA DE CLIENTES EN NAVEGADOR (panel real, 5 clientes de ejemplo, 1366×860 y 390×844)');
  console.log('  ' + '─'.repeat(100));
  for (const l of lineas) console.log(l);
  console.log(`  ${[...letras].join(' | ')}`);
  if (hojasQueFaltan.length) r.ciegos.push(`el índice del panel enlaza hojas que no están en disco: ${hojasQueFaltan.join(', ')}`);
  console.log(`  control positivo sembrado: ${controles.join(' · ') || 'NO CORRIÓ'}`);
  for (const e of erroresEnControl) console.log('  (error de página en el control, no juzgado) ' + e);
  console.log('  ' + '─'.repeat(100));
  if (controles.length !== 2) r.ciegos.push(`el control positivo corrió ${controles.length} de 2 siembras`);
  if (r.ciegos.length) {
    console.error('\n  🔴 NO SUPE MEDIR — esto NO es «la lista está bien»:\n');
    for (const c of r.ciegos) console.error('     · ' + c);
  }
  if (r.hallazgos.length) {
    console.error(`\n  🔴 ${r.hallazgos.length} HALLAZGO(S) EN LA LISTA DE CLIENTES:\n`);
    for (const h of r.hallazgos) console.error('     · ' + h);
  }
  const v = veredictoDe(r);
  if (v.codigo !== 0) {
    console.error('\n  ' + v.linea + '\n');
    process.exit(v.codigo);
  }
  console.log(`\n  ✔ los ${CASOS.length} anchos (con y sin notas) y las 2 siembras del control.\n`);
}
