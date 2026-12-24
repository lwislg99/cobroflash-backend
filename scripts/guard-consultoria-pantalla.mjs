// scripts/guard-consultoria-pantalla.mjs — SCRUM-2004 ② · /consultoria a 390 y 1440 px
//
//   node scripts/guard-consultoria-pantalla.mjs
//   CONSULTORIA_PUBLIC=<otro árbol>/public node scripts/guard-consultoria-pantalla.mjs
//
// Mide EN NAVEGADOR la página como la recibe el visitante (con movimiento, recorrida de arriba
// abajo y esperada hasta que todo se ha revelado), a los dos anchos del ticket, tres cosas que se
// juzgan POR SEPARADO y se informan por separado:
//
//   (a) DESBORDE HORIZONTAL. Árbitro: `scrollWidth > clientWidth` con el `overflow-x` del html y
//       del body puesto a `visible` un instante — un `overflow-x: clip` esconde la barra sin
//       encoger el contenido (lección de `guard:ficha-de-factura`). Nombra qué se sale.
//   (b) OBJETIVOS TÁCTILES. El área que RECIBE EL TOQUE, con el medidor único de la casa
//       (`_medidor-de-toque.mjs`: árbitro por `elementsFromPoint`, desde el centro, con bisección),
//       contra `minimoPara(ancho)`: 44 px a 390 (AB6) y 36 px a 1440 (DESIGN.md §5, decisión del
//       fundador del 15-sep-2026). No se elige aquí: es la misma cifra que exige `guard:objetivo-tactil`.
//   (c) CONTRASTE AA de cada texto pintado, con el MISMO medidor que `guard:contraste`
//       (`_contraste-en-pagina.mjs`): 4,5:1, o 3:1 en texto grande.
//
// CONTROL de cada detector, sembrado en la propia página antes de juzgar: un bloque de 3000 px de
// ancho, un botón de 20 px de alto y un texto #333 sobre el fondo oscuro. Si alguno no se denuncia,
// ese detector NO SUPO MEDIR y lo dice. Sin WebGL la escena 3D no se pinta y la página medida no
// es la del visitante: también se dice (ciego).
// Salidas: 0 · 1 hallazgo · 2 no supe medir · 3 no arranca · 4 sin servidor.
import path from 'node:path';
import { createRequire } from 'node:module';
import { lanzarNavegador } from './_navegador.mjs';
import { veredictoDe } from './_hallazgos-y-ciegos.mjs';
import { FUENTE_MEDIDOR, INTERACTIVOS, minimoPara } from './_medidor-de-toque.mjs';
import { fuenteDelMedidor } from './_contraste-en-pagina.mjs';
import { medirEnReposo } from './_medir-en-reposo.mjs';
import { RAIZ, ANCHOS, ARGS_WEBGL, publicoDe, servir, abrir, recorrer, hayWebGL, pausa } from './_banco-consultoria.mjs';

// El catálogo del meta-guard (SCRUM-1798c): cada mutación tiene que hacer salir 1 a este guard con una
// línea que diga `cae`. Las corre también, sobre una COPIA, docs/master/evidencias/SCRUM-2004/mutar.mjs.
export const MUTACIONES_QUE_ME_TUMBAN = [
  {
    // (a) la frase del héroe, con 600 px de ancho mínimo
    fichero: 'public/consultoria/consultoria.css',
    de: '.frase { font-size:',
    a: '.frase { min-width: 600px; font-size:',
    cae: '🔴 SE SALE',
  },
  {
    // (b) los botones de los departamentos, a 30 px
    fichero: 'public/consultoria/consultoria.css',
    de: '.ofi-deps button { min-height: 44px;',
    a: '.ofi-deps button { min-height: 30px !important; height: 30px; padding-block: 0 !important;',
    cae: ' cortos',
  },
  {
    // (c) el texto de apoyo de las secciones, casi del color del fondo
    fichero: 'public/consultoria/consultoria.css',
    de: 'line-height: 1.65; color: var(--mut); max-width: 58ch;',
    a: 'line-height: 1.65; color: #3A3A40 !important; max-width: 58ch;',
    cae: ' por debajo',
  },
];

const puppeteer = createRequire(path.join(RAIZ, 'package.json'))('puppeteer-core');

/** Lo que tardan en revelarse las secciones (el `setTimeout` de 3 s de la v1) y la maqueta (4 s), con margen. */
const ESPERA_REVELADO_MS = 4500;
const MARCA = 'data-guard-2004';
const MEDIR = fuenteDelMedidor();

const hallazgos = [];
const ciegos = [];

/** Desborde: devuelve `{ sw, cw, culpables }` con el overflow-x liberado un instante. */
function medirDesborde() {
  const { document, getComputedStyle } = globalThis; // los del navegador: esto corre en la página
  const h = document.documentElement, b = document.body;
  const antes = [h.style.overflowX, b.style.overflowX];
  h.style.overflowX = 'visible'; b.style.overflowX = 'visible';
  const sw = h.scrollWidth, cw = h.clientWidth;
  const culpables = [];
  if (sw > cw + 1) {
    for (const el of document.body.querySelectorAll('*')) {
      const r = el.getBoundingClientRect();
      if (r.width && r.right > cw + 1 && getComputedStyle(el).position !== 'fixed') {
        const padreSale = el.parentElement && el.parentElement.getBoundingClientRect().right > cw + 1;
        if (!padreSale || culpables.length < 1) culpables.push(`${el.tagName.toLowerCase()}${el.id ? '#' + el.id : ''}${typeof el.className === 'string' && el.className ? '.' + el.className.trim().split(/\s+/).join('.') : ''} (borde derecho ${Math.round(r.right)} px)`);
      }
      if (culpables.length >= 6) break;
    }
  }
  h.style.overflowX = antes[0]; b.style.overflowX = antes[1];
  return { sw, cw, culpables };
}

async function medirToque(page, ancho, soloSembrado = false) {
  return page.evaluate(async (SEL, minimo, marca, solo) => {
    const out = [];
    const els = [...document.querySelectorAll(SEL)].filter((el) => {
      if (solo !== el.hasAttribute(marca)) return false;
      if (el.closest('[hidden]') || el.closest('[aria-hidden="true"]')) return false;
      const cs = getComputedStyle(el);
      return cs.display !== 'none' && cs.visibility !== 'hidden' && el.getClientRects().length > 0;
    });
    for (const el of els) {
      const r = await window.__areaDeToque(el, SEL, { scroll: true });
      const nombre = (el.getAttribute('aria-label') || el.textContent || el.getAttribute('name') || el.tagName).replace(/\s+/g, ' ').trim().slice(0, 40);
      out.push({ nombre, etiqueta: el.tagName.toLowerCase() + (typeof el.className === 'string' && el.className ? '.' + el.className.trim().split(/\s+/)[0] : ''), ...r, corto: r.tocable !== undefined && r.tocable < minimo });
    }
    window.scrollTo(0, 0);
    return out;
  }, INTERACTIVOS, minimoPara(ancho), MARCA, soloSembrado);
}

const nav = await lanzarNavegador(puppeteer, { args: [...ARGS_WEBGL] });
const s = await servir({});
console.log('SCRUM-2004 ② · /consultoria a ' + ANCHOS.join(' y ') + ' px: desborde, objetivos táctiles y contraste AA');
console.log(`  página medida: ${publicoDe()}${path.sep}consultoria`);

for (const ancho of ANCHOS) {
  const { page, red } = await abrir(nav, s.base, { ancho });
  if (!(await hayWebGL(page))) { console.log(`  ⬜ ${ancho} px: sin WebGL — la escena 3D no se pinta y esta no es la página del visitante`); ciegos.push(`${ancho} sin WebGL`); }
  if (red.fallidos.length) { console.log(`  ⬜ ${ancho} px: no llegó ${red.fallidos.map((f) => f.url + ' (' + f.error + ')').join(', ')}`); ciegos.push(`${ancho} red`); }
  await recorrer(page);
  await pausa(ESPERA_REVELADO_MS);
  await page.evaluate(FUENTE_MEDIDOR);

  // (a) DESBORDE
  const d = await page.evaluate(medirDesborde);
  console.log(`  ${ancho} px · (a) desborde: scrollWidth ${d.sw} · clientWidth ${d.cw} → ${d.sw > d.cw + 1 ? '🔴 SE SALE' : 'no se sale ✔'}`);
  if (d.sw > d.cw + 1) { hallazgos.push(`${ancho} desborde`); for (const c of d.culpables) console.log('        sale: ' + c); }

  // (b) TÁCTILES
  const toques = await medirToque(page, ancho);
  const cortos = toques.filter((t) => t.corto);
  const sinMedir = toques.filter((t) => t.error);
  console.log(`  ${ancho} px · (b) objetivos táctiles: ${toques.length} medidos · mínimo ${minimoPara(ancho)} px → ${cortos.length ? '🔴 ' + cortos.length + ' cortos' : 'todos llegan ✔'}${sinMedir.length ? ' · ⬜ ' + sinMedir.length + ' sin medir' : ''}`);
  if (toques.length === 0) { console.log('        ⬜ cero objetivos medidos: eso no es «todos llegan», es no haber mirado'); ciegos.push(`${ancho} táctiles vacío`); }
  for (const t of cortos) { console.log(`        ${t.tocable} px de toque (caja ${t.caja}) · ${t.etiqueta} «${t.nombre}»`); hallazgos.push(`${ancho} táctil ${t.nombre}`); }
  for (const t of sinMedir) { console.log(`        ⬜ ${t.etiqueta} «${t.nombre}»: ${t.error}`); ciegos.push(`${ancho} táctil ${t.nombre}`); }

  // (c) CONTRASTE
  const filas = (await medirEnReposo(page, MEDIR)).filter((f) => !f.inactivo);
  const bajo = new Map();
  for (const f of filas) if (f.ratio < f.umbral && !f.gradiente) bajo.set(`${f.texto}|${f.fondo}|${f.muestra}`, f);
  const conDegradado = filas.filter((f) => f.gradiente).length;
  console.log(`  ${ancho} px · (c) contraste AA: ${filas.length} textos medidos → ${bajo.size ? '🔴 ' + bajo.size + ' por debajo' : 'todos AA ✔'}${conDegradado ? ` · ${conDegradado} sobre degradado/imagen (su fondo no es un color plano: no se juzgan)` : ''}`);
  if (filas.length === 0) { console.log('        ⬜ cero textos medidos: no haber mirado'); ciegos.push(`${ancho} contraste vacío`); }
  for (const f of bajo.values()) { console.log(`        ${f.ratio}:1 (umbral ${f.umbral}) · ${f.texto} sobre ${f.fondo} · ${f.clase} «${f.muestra}»`); hallazgos.push(`${ancho} contraste ${f.muestra}`); }

  // CONTROL de los tres detectores: lo sembrado TIENE que denunciarse.
  await page.evaluate((marca) => {
    const ancho = document.createElement('div'); ancho.setAttribute(marca, ''); ancho.style.width = '3000px'; ancho.style.height = '4px'; document.body.appendChild(ancho);
    const b = document.createElement('button'); b.setAttribute(marca, ''); b.textContent = 'x'; b.style.cssText = 'height:20px;min-height:0;padding:0;line-height:20px;font-size:12px;position:relative;z-index:50;display:block';
    document.querySelector('main, section, body').appendChild(b);
    const p = document.createElement('p'); p.setAttribute(marca, ''); p.textContent = 'control de contraste'; p.style.cssText = 'color:#333;background:#0A0A0C;position:relative;z-index:50';
    document.body.appendChild(p);
  }, MARCA);
  const dC = await page.evaluate(medirDesborde);
  const tC = await medirToque(page, ancho, true);
  const cC = (await medirEnReposo(page, MEDIR)).filter((f) => f.muestra === 'control de contraste' && f.ratio < f.umbral);
  const controles = { desborde: dC.sw > dC.cw + 1, toque: tC.some((t) => t.corto), contraste: cC.length > 0 };
  const fallan = Object.entries(controles).filter(([, v]) => !v).map(([k]) => k);
  console.log(`  ${ancho} px · control sembrado: ${fallan.length ? '⬜ NO denunciado por: ' + fallan.join(', ') : 'los tres detectores lo denuncian ✔'}`);
  for (const k of fallan) ciegos.push(`${ancho} control ${k}`);
  if (red.cortados.length) console.log(`  ${ancho} px · terceros NO declarados, cortados: ${red.cortados.join(', ')}`);
  await page.close();
}

await s.cerrar();
const v = veredictoDe({ hallazgos, ciegos });
console.log(v.linea);
await nav.close();
process.exit(v.codigo);
