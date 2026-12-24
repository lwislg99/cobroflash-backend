// SCRUM-1637d · la página del panel (`dashboard/index.html`) no lleva ni un `style="…"`, y el
// recuadro de firma no mete estilos por `innerHTML`. Lo que decían vive en styles.css con el MISMO valor.
//
// La política CSP estricta no pinta un estilo en línea. El script en línea que registra el service worker sigue en la página:
// `scrum670` exige que esté (SCRUM-1637f). La igualdad en pantalla (píxeles y
// estilos calculados) la mide `docs/master/evidencias/SCRUM-1637/banco-panel-sin-estilos.mjs`.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { leerFuente } from './_guard-texto.mjs';
import { sinComentarios } from './_scripts-de-la-pagina.mjs';

const RAIZ = path.resolve(import.meta.dirname, '..');
const leer = (r) => fs.readFileSync(path.join(RAIZ, r), 'utf8');
const HTML = sinComentarios(leer('public/dashboard/index.html'));
const PAD = leer('public/dashboard/js/signaturePad.js');
const CSS = leerFuente(path.join(RAIZ, 'public/dashboard/css/styles.css'), { ancla: '#global-search-wrap' });

export const MUTACIONES_QUE_ME_TUMBAN = [
  { fichero: 'public/dashboard/css/styles.css', de: '#req-badge, #nav-quotes-badge, #nav-invoices-badge { display: none; }', a: '#req-badge, #nav-quotes-badge { display: none; }', cae: 'SCRUM-1637d ①' },
  { fichero: 'public/dashboard/css/styles.css', de: '.firma-pad__pista { margin: 0 0 12px;', a: '.firma-pad__pista { margin: 0 0 13px;', cae: 'SCRUM-1637d ①' },
  { fichero: 'public/dashboard/index.html', de: '<div class="global-search__caja">', a: '<div class="global-search__caja" style="position:relative">', cae: 'SCRUM-1637d ②' },
  { fichero: 'public/dashboard/js/signaturePad.js', de: '<h3 class="firma-pad__titulo">', a: '<h3>', cae: 'SCRUM-1637d ③' },
];

// Lo que decía el `style="…"` de cada sitio, medido en origin/main cd1c10438 antes de quitarlo.
const REGLAS = [
  ['#req-badge, #nav-quotes-badge, #nav-invoices-badge', 'display:none'],
  // Las dos primeras ya estaban en la hoja; el resto es lo que iba en línea.
  ['#global-search-wrap', 'display:flex;flex-direction:column;flex:1;max-width:340px;margin:0 16px;position:relative'],
  ['.global-search__caja', 'position:relative'],
  ['.global-search__lupa', 'position:absolute;left:10px;top:50%;transform:translateY(-50%);width:15px;height:15px;color:var(--neutral-400);pointer-events:none'],
  ['#global-search-input', 'width:100%;padding:7px 12px 7px 32px;border:1.5px solid var(--neutral-200);border-radius:var(--radius-full);font-size:13.5px;background:var(--neutral-50);color:var(--neutral-800);transition:border-color .12s,background .12s;font-family:inherit'],
  ['#global-search-dropdown', 'display:none;position:absolute;top:calc(100% + 6px);left:0;right:0;background:#fff;border:1px solid var(--neutral-200);border-radius:var(--radius-lg);box-shadow:var(--shadow-lg);z-index:300;max-height:400px;overflow-y:auto'],
  ['.firma-pad__titulo', 'margin:0 0 4px;font-size:1.05rem;font-weight:700;color:var(--ink)'],
  ['.firma-pad__pista', 'margin:0 0 12px;font-size:13px;color:var(--muted)'],
  ['.firma-pad__concepto', 'padding:5px 0;border-bottom:1px solid var(--border)'],
  ['.firma-pad__cantidad', 'padding:5px 0 5px 12px;border-bottom:1px solid var(--border);text-align:right;white-space:nowrap'],
  ['.firma-pad__sin-lineas', 'padding:5px 0;color:var(--muted)'],
];
const normal = (d) => d.split(';').map((x) => x.trim().replace(/\s*:\s*/, ':')).filter(Boolean).join(';');
const reglasDe = (selector) => [...CSS.matchAll(/([^{}]+)\{([^{}]*)\}/g)].filter((m) => m[1].trim() === selector).map((m) => normal(m[2]));

test('SCRUM-1637d ① · cada estilo que iba en línea está en styles.css con el mismo valor', () => {
  // La regla del móvil (`@media … { #global-search-wrap { display:none } }`) es otra y ya existía: no cuenta aquí.
  const dicen = (selector) => reglasDe(selector).filter((d) => d !== 'display:none' || selector.startsWith('#req-badge'));
  for (const [selector, declaraciones] of REGLAS) {
    assert.deepEqual(dicen(selector), [declaraciones], `🔴 ${selector} no dice lo que decía su style en línea`);
  }
});

test('SCRUM-1637d ② · la página del panel no lleva ningún estilo en línea', () => {
  assert.ok(HTML.includes('id="global-search-dropdown"'), '🔴 CIEGO: no estoy leyendo la página del panel');
  assert.deepEqual(HTML.match(/<[^>]*\sstyle\s*=[^>]*>|<style\b/gi) || [], [], '🔴 estilo en línea en index.html: la política estricta no lo pinta');
});

test('SCRUM-1637d ③ · el recuadro de firma pone cada clase una vez y ningún estilo por innerHTML', () => {
  for (const c of ['titulo', 'pista', 'concepto', 'cantidad', 'sin-lineas']) {
    assert.equal(PAD.split(`class="firma-pad__${c}"`).length - 1, 1, `🔴 class="firma-pad__${c}" no está una vez`);
  }
  assert.equal(PAD.split('style="').length - 1, 0, '🔴 signaturePad.js vuelve a meter un style en línea');
});
