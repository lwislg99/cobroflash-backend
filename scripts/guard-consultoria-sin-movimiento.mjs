// scripts/guard-consultoria-sin-movimiento.mjs — SCRUM-2004 ③ · con `prefers-reduced-motion`
//
//   node scripts/guard-consultoria-sin-movimiento.mjs
//   CONSULTORIA_PUBLIC=<otro árbol>/public node scripts/guard-consultoria-sin-movimiento.mjs
//
// Con el sistema pidiendo MENOS MOVIMIENTO, la página se carga, se recorre entera y se deja quieta;
// entonces, durante una ventana de 1,5 s en la que nadie la toca, se juzga:
//
//   (a) NADA SE ANIMA. Tres sondas INDEPENDIENTES, porque cada una ve una familia distinta:
//       · `document.getAnimations()` en curso — animaciones y transiciones CSS y Web Animations;
//       · llamadas a `requestAnimationFrame` en la ventana — los bucles de canvas/WebGL;
//       · mutaciones del DOM en la ventana — contadores, máquinas de escribir y `setInterval`.
//   (b) TODO EL CONTENIDO SE VE. Cada texto que la página enseña CON movimiento (cargada igual,
//       recorrida y esperada) tiene que verse SIN él: opacidad efectiva (la de todos sus
//       antepasados multiplicada) ≥ 0,5 y nada de `visibility:hidden`. Y cada `canvas` que no es
//       decorativo (`aria-hidden` no) tiene que tener algo pintado: un lienzo vacío es contenido
//       que no se ve. El lienzo se fotografía DOS veces, puesto y escondido, y se comparan píxel a píxel
//       dentro de la propia página: si no cambia nada, lo que se veía era el fondo. Sin dependencias nuevas.
//
// CONTROL: antes de juzgar se siembra en la página una animación CSS y un bucle de rAF: si las
// sondas no los ven, NO SUPE MEDIR. Y la página CON movimiento tiene que dar al menos un texto
// visible (si no, la comparación de (b) sería contra el vacío).
// Salidas: 0 · 1 hallazgo · 2 no supe medir · 3 no arranca · 4 sin servidor.
import path from 'node:path';
import { createRequire } from 'node:module';
import { lanzarNavegador } from './_navegador.mjs';
import { veredictoDe } from './_hallazgos-y-ciegos.mjs';
import { RAIZ, ANCHOS, ARGS_WEBGL, publicoDe, servir, abrir, recorrer, hayWebGL, pausa, claveDe } from './_banco-consultoria.mjs';

// El catálogo del meta-guard (SCRUM-1798c): cada mutación tiene que hacer salir 1 a este guard con una
// línea que diga `cae`. Las corre también, sobre una COPIA, docs/master/evidencias/SCRUM-2004/mutar.mjs.
export const MUTACIONES_QUE_ME_TUMBAN = [
  {
    // (a) un bucle de pintado que no mira si se pidió menos movimiento
    fichero: 'public/consultoria/consultoria.js',
    de: 'var pendiente = false;',
    a: 'var pendiente = false; (function b2004() { requestAnimationFrame(b2004); })();',
    cae: '🔴 SE MUEVE',
  },
  {
    // (a) una animación CSS fuera del @media de movimiento
    fichero: 'public/consultoria/consultoria.css',
    de: '.kick { font:',
    a: '@keyframes g2004m { to { opacity: .6; } } .kick { animation: g2004m 1s infinite alternate !important; font:',
    cae: 'animación: g2004m',
  },
  {
    // (b) los textos de apoyo, casi invisibles sólo sin movimiento
    fichero: 'public/consultoria/consultoria.css',
    de: '.frase { font-size:',
    a: '@media (prefers-reduced-motion: reduce) { .p { opacity: .2 !important; } } .frase { font-size:',
    cae: 'no se ve: «',
  },
  {
    // (b) un lienzo no decorativo que se queda vacío
    fichero: 'public/consultoria/index.html',
    de: '<ul class="cifras"',
    a: '<canvas id="g2004-vacio" width="300" height="150"></canvas><ul class="cifras"',
    cae: 'lienzo #g2004-vacio: 🔴 VACÍO',
  },
];

const puppeteer = createRequire(path.join(RAIZ, 'package.json'))('puppeteer-core');
const VENTANA_MS = 1500;
const ESPERA_MS = 4500;

const hallazgos = [];
const ciegos = [];

/** Los textos visibles: clave → muestra. Opacidad efectiva ≥ 0,5, visibles y con caja. */
function textosVisibles() {
  const { document, NodeFilter, getComputedStyle } = globalThis; // los del navegador: esto corre en la página
  const out = {};
  const w = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
  for (let n = w.nextNode(); n; n = w.nextNode()) {
    const t = (n.nodeValue || '').trim();
    const el = n.parentElement;
    if (!t || !el || el.closest('script,style,template,noscript,[hidden],[aria-hidden="true"]')) continue;
    if (!el.getClientRects().length) continue;
    let op = 1, oculto = false;
    for (let e = el; e && e.nodeType === 1; e = e.parentElement) {
      const cs = getComputedStyle(e);
      op *= parseFloat(cs.opacity);
      if (cs.display === 'none') oculto = true;
    }
    if (getComputedStyle(el).visibility === 'hidden') oculto = true;
    out[t.replace(/\s+/g, '')] = { muestra: t.slice(0, 60), visible: !oculto && op >= 0.5, opacidad: Math.round(op * 1000) / 1000 };
  }
  return out;
}

async function ventana(page) {
  return page.evaluate(async (ms) => {
    const r0 = window.__banco.raf, m0 = window.__banco.mutaciones;
    await new Promise((r) => setTimeout(r, ms));
    const anims = document.getAnimations().filter((a) => a.playState === 'running')
      .map((a) => (a.animationName || a.transitionProperty || a.constructor.name) + ' @ ' + (a.effect && a.effect.target ? a.effect.target.tagName.toLowerCase() + (a.effect.target.className ? '.' + String(a.effect.target.className).split(' ')[0] : '') : '?'));
    return { raf: window.__banco.raf - r0, mutaciones: window.__banco.mutaciones - m0, anims };
  }, VENTANA_MS);
}

/** ¿Tiene algo pintado este lienzo? Más de un color en su sitio, y que alguno lo ponga ÉL: sin él, la foto cambia. */
async function lienzoPintado(page, id) {
  const caja = await page.evaluate((i) => { const c = document.getElementById(i); if (!c) return null; c.scrollIntoView({ block: 'center' }); const r = c.getBoundingClientRect(); return { x: r.left, y: r.top, width: r.width, height: r.height }; }, id);
  if (!caja || !caja.width || !caja.height) return { pintado: false, motivo: 'sin caja' };
  await pausa(300);
  const caja2 = await page.evaluate((i) => { const r = document.getElementById(i).getBoundingClientRect(); return { x: r.left, y: r.top, width: r.width, height: r.height }; }, id);
  const png = await page.screenshot({ clip: caja2, encoding: 'base64' });
  await page.evaluate((i) => document.getElementById(i).style.setProperty('visibility', 'hidden', 'important'), id);
  const sinEl = await page.screenshot({ clip: caja2, encoding: 'base64' });
  await page.evaluate((i) => document.getElementById(i).style.removeProperty('visibility'), id);
  return page.evaluate(async (b64, b64sin) => {
    const pixeles = async (b) => {
      const img = new Image(); img.src = 'data:image/png;base64,' + b; await img.decode();
      const c = document.createElement('canvas'); c.width = img.width; c.height = img.height;
      const x = c.getContext('2d'); x.drawImage(img, 0, 0);
      return x.getImageData(0, 0, c.width, c.height).data;
    };
    const d = await pixeles(b64), f = await pixeles(b64sin);
    let suyos = 0;
    for (let i = 0; i < d.length; i += 4) if (Math.abs(d[i] - f[i]) + Math.abs(d[i + 1] - f[i + 1]) + Math.abs(d[i + 2] - f[i + 2]) > 12) suyos += 1;
    const colores = new Set();
    for (let i = 0; i < d.length; i += 4 * 37) { colores.add((d[i] >> 3) + ',' + (d[i + 1] >> 3) + ',' + (d[i + 2] >> 3)); if (colores.size > 8) break; }
    return { pintado: colores.size > 2 && suyos > 0, colores: colores.size, suyos };
  }, png, sinEl);
}

const nav = await lanzarNavegador(puppeteer, { args: [...ARGS_WEBGL] });
const s = await servir({});
console.log('SCRUM-2004 ③ · /consultoria con prefers-reduced-motion: nada se anima y todo se ve');
console.log(`  página medida: ${publicoDe()}${path.sep}consultoria`);

for (const ancho of ANCHOS) {
  // La referencia: CON movimiento, recorrida y esperada. Lo que aquí se ve, sin movimiento también.
  const con = await abrir(nav, s.base, { ancho, reduce: false });
  await recorrer(con.page); await pausa(ESPERA_MS);
  const vistosCon = await con.page.evaluate(textosVisibles);
  await con.page.close();
  const referencia = Object.entries(vistosCon).filter(([, v]) => v.visible);
  if (referencia.length === 0) { console.log(`  ⬜ ${ancho} px: con movimiento no se ve NINGÚN texto; comparar contra eso es comparar contra el vacío`); ciegos.push(`${ancho} referencia vacía`); continue; }

  const { page, red } = await abrir(nav, s.base, { ancho, reduce: true });
  const gl = await hayWebGL(page);
  if (!gl) { console.log(`  ⬜ ${ancho} px: sin WebGL — la escena 3D no se ejercita`); ciegos.push(`${ancho} sin WebGL`); }
  if (red.fallidos.length) { console.log(`  ⬜ ${ancho} px: no llegó ${red.fallidos.map((f) => f.url).join(', ')}`); ciegos.push(`${ancho} red`); }
  await recorrer(page); await pausa(ESPERA_MS);

  // (a) NADA SE ANIMA
  const q = await ventana(page);
  const mueve = q.raf > 0 || q.mutaciones > 0 || q.anims.length > 0;
  console.log(`  ${ancho} px · (a) en ${VENTANA_MS} ms quieta: ${q.raf} rAF · ${q.mutaciones} mutaciones del DOM · ${q.anims.length} animaciones CSS en curso → ${mueve ? '🔴 SE MUEVE' : 'nada se anima ✔'}`);
  for (const a of q.anims.slice(0, 6)) console.log('        animación: ' + a);
  if (q.raf > 0) hallazgos.push(`${ancho} rAF`);
  if (q.mutaciones > 0) hallazgos.push(`${ancho} mutaciones`);
  if (q.anims.length) hallazgos.push(`${ancho} animaciones CSS`);

  // (b) TODO SE VE
  const vistosSin = await page.evaluate(textosVisibles);
  const perdidos = referencia.filter(([k]) => !(vistosSin[k] && vistosSin[k].visible));
  console.log(`  ${ancho} px · (b) textos visibles con movimiento: ${referencia.length} → sin movimiento se ven ${referencia.length - perdidos.length}${perdidos.length ? ' · 🔴 ' + perdidos.length + ' NO' : ' ✔'}`);
  for (const [k, v] of perdidos.slice(0, 10)) console.log(`        no se ve: «${v.muestra}»${vistosSin[k] ? ' (opacidad ' + vistosSin[k].opacidad + ')' : ' (no está)'}`);
  for (const [k] of perdidos) hallazgos.push(`${ancho} no se ve ${k.slice(0, 30)}`);
  const lienzos = await page.evaluate(() => [...document.querySelectorAll('canvas')].filter((c) => !c.closest('[aria-hidden="true"]')).map((c) => c.id || '(sin id)'));
  for (const id of lienzos) {
    if (!gl) break;
    const r = await lienzoPintado(page, id);
    console.log(`  ${ancho} px · (b) lienzo #${id}: ${r.pintado ? 'pintado ✔' : '🔴 VACÍO (' + (r.motivo || r.colores + ' colores, ' + r.suyos + ' píxeles suyos') + ')'}`);
    if (!r.pintado) hallazgos.push(`${ancho} lienzo ${id} vacío`);
  }

  // CONTROL: lo sembrado TIENE que verse en las sondas de (a).
  await page.evaluate(() => {
    const st = document.createElement('style'); st.textContent = '@keyframes g2004{to{opacity:.5}} .g2004{animation:g2004 1s infinite alternate}'; document.head.appendChild(st);
    const d = document.createElement('div'); d.className = 'g2004'; d.textContent = '.'; document.body.appendChild(d);
    let n = 0; const bucle = () => { n += 1; d.dataset.n = String(n); if (n < 200) requestAnimationFrame(bucle); }; requestAnimationFrame(bucle);
  });
  const c = await ventana(page);
  const ve = c.raf > 0 && c.mutaciones > 0 && c.anims.length > 0;
  console.log(`  ${ancho} px · control sembrado (animación CSS + bucle rAF): ${ve ? 'las tres sondas lo ven ✔' : '⬜ NO lo ven (' + JSON.stringify({ raf: c.raf, mutaciones: c.mutaciones, anims: c.anims.length }) + ')'}`);
  if (!ve) ciegos.push(`${ancho} control`);
  await page.close();
}

await s.cerrar();
const v = veredictoDe({ hallazgos, ciegos });
console.log(v.linea);
await nav.close();
process.exit(v.codigo);
